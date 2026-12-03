"""Exploratory check (defined after the registered test): do routes need evidence from their own group?

About two thirds of the kept routes are learned from fewer than 3 species of their own group; their strength
then comes mostly from the all-species route between the same two places (the smoothing prior). This asks
whether the registered model would do better if routes needed some evidence of their own.
Run from the repo root:  python pipeline/scripts/evidence_check.py
"""
import numpy as np

from stowaway import config as C, data, model
from stowaway.robustness import YEARS, Frame


def routes_with_evidence(d, T, min_e: int, reprune: bool) -> model.Routes:
    r = model.learn_routes(d, T)
    if not reprune:  # drop thin routes from the registered set
        q = np.where(r.eligible >= min_e, r.q, 0.0).astype(np.float32)
        return model.Routes(T, r.learned_until, q, r.moved, r.eligible)
    # re-prune: choose the 40 strongest among routes with enough evidence
    end = min(T, C.ROUTES_LEARNED_UNTIL)
    before, arrived = d.Y <= end - C.WINDOW, (d.Y > end - C.WINDOW) & (d.Y <= end)
    ma, ea = model._counts(before, arrived)
    base = ma.sum() / max(ea.sum(), 1.0)
    q_all = (ma + C.SHRINK * base) / (ea + C.SHRINK)
    np.fill_diagonal(q_all, 0.0)
    R = d.Y.shape[1]
    q = np.zeros_like(r.q)
    for g in range(len(C.GROUP_ORDER)):
        m = d.group_idx == g
        mv, el = model._counts(before[m], arrived[m])
        qg = (mv + C.SHRINK * q_all) / (el + C.SHRINK)
        qg[el < min_e] = 0.0
        np.fill_diagonal(qg, 0.0)
        keep = np.zeros_like(qg, dtype=bool)
        top = np.argsort(-qg, axis=0, kind="stable")[: C.ROUTES_PER_TARGET]
        keep[top, np.arange(R)[None, :]] = True
        np.fill_diagonal(keep, False)
        q[g] = np.where(keep & (qg > 0), qg, 0.0)
    return model.Routes(T, r.learned_until, q, r.moved, r.eligible)


if __name__ == "__main__":
    d = data.load()
    frames = {T: Frame(d, T) for T in YEARS}
    print("# Do routes need evidence from their own group? (exploratory)\n")
    print("Hits per 100 picks, the registered 30 places.\n")
    print("| Variant | " + " | ".join(str(T) for T in YEARS) + " |")
    print("| --- |" + " --- |" * len(YEARS))
    print("| Registered model | " + " | ".join(f"{frames[T].hits(frames[T].graph()).mean():.2f}" for T in YEARS) + " |")
    for min_e in (1, 3, 5):
        for reprune in (False, True):
            name = f"{'Re-pruned' if reprune else 'Dropped'}: routes need {min_e}+ species of their group"
            print(f"| {name} | " + " | ".join(f"{frames[T].hits(frames[T].graph(routes_with_evidence(d, T, min_e, reprune))).mean():.2f}" for T in YEARS) + " |")
    print("| Size rule | " + " | ".join(f"{frames[T].hits(frames[T].size).mean():.2f}" for T in YEARS) + " |")
    print("| Neighbour rule | " + " | ".join(f"{frames[T].hits(frames[T].neighbour).mean():.2f}" for T in YEARS) + " |")
