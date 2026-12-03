"""The route model and the two baselines, in numpy.

This is the fast twin of the Cypher in queries/learn/ (route learning) and
queries/watchlist.cypher (scoring). The stores are built and scored in Relate;
pipeline/tests/test_learn_parity.py checks this module agrees with them.

The idea in one sentence: if species that were in place A kept turning up in
place B during the last ten years, then a species in A now is a candidate for B.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import config as C
from .data import Data


@dataclass
class Routes:
    """Route strengths learned for one capsule.

    q[g, a, b]: for taxon group g, the share of species present in a (and not
    in b) ten years before the learning end that were first recorded in b in
    the ten years up to it. Pruned to the strongest ROUTES_PER_TARGET per (g, b).
    """
    as_of: int
    learned_until: int
    q: np.ndarray        # (groups, regions, regions), 0 where pruned
    moved: np.ndarray    # (groups, regions, regions) numerator counts
    eligible: np.ndarray  # (groups, regions, regions) denominator counts


def _counts(present_before: np.ndarray, arrived: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    A = present_before.astype(np.float32)
    moved = A.T @ arrived.astype(np.float32)      # in a before, first recorded in b during the window
    eligible = A.T @ (1.0 - A)                    # in a before, not in b before
    # counts are exact integers in float32; do the divisions in float64 like Relate does
    return moved.astype(np.float64), eligible.astype(np.float64)


def learn_routes(d: Data, as_of: int) -> Routes:
    end = min(as_of, C.ROUTES_LEARNED_UNTIL)
    Y = d.Y
    before = Y <= end - C.WINDOW
    arrived = (Y > end - C.WINDOW) & (Y <= end)
    moved_all, elig_all = _counts(before, arrived)
    base = moved_all.sum() / max(elig_all.sum(), 1.0)
    q_all = (moved_all + C.SHRINK * base) / (elig_all + C.SHRINK)
    np.fill_diagonal(q_all, 0.0)
    g_idx = d.group_idx
    G, R = len(C.GROUP_ORDER), Y.shape[1]
    q = np.zeros((G, R, R), dtype=np.float32)
    mv = np.zeros_like(q)
    el = np.zeros_like(q)
    for g in range(G):
        m = g_idx == g
        moved, elig = _counts(before[m], arrived[m])
        qg = (moved + C.SHRINK * q_all) / (elig + C.SHRINK)
        np.fill_diagonal(qg, 0.0)
        # keep the strongest incoming routes per target; ties go to the lower place id (stable sort),
        # the same rule as ORDER BY q DESC, a.id in queries/learn/03_one_group.cypher
        keep = np.zeros_like(qg, dtype=bool)
        top = np.argsort(-qg, axis=0, kind="stable")[: C.ROUTES_PER_TARGET]
        keep[top, np.arange(R)[None, :]] = True
        np.fill_diagonal(keep, False)
        q[g] = np.where(keep, qg, 0.0)
        mv[g] = np.where(keep, moved, 0.0)
        el[g] = np.where(keep, elig, 0.0)
    return Routes(as_of=as_of, learned_until=end, q=q, moved=mv, eligible=el)


def present(d: Data, T: int) -> np.ndarray:
    return d.Y <= T


def weights(d: Data, T: int) -> np.ndarray:
    P = present(d, T)
    return np.where(d.Y > T - C.RECENT_YEARS, 1.0, C.OLD_WEIGHT).astype(np.float32) * P


def graph_score(d: Data, routes: Routes, T: int) -> np.ndarray:
    """score[t, b] = 1 - prod over sources a of (1 - q[g(t), a, b]) ** w(t, a)."""
    W = weights(d, T)
    g_idx = d.group_idx
    S = np.zeros(d.Y.shape, dtype=np.float32)
    for g in range(len(C.GROUP_ORDER)):
        m = g_idx == g
        lq = np.log1p(-np.clip(np.round(routes.q[g], 6), 0.0, C.Q_CAP)).astype(np.float32)
        S[m] = 1.0 - np.exp(W[m] @ lq)
    return S + C.TIEBREAK * present(d, T).sum(axis=1, keepdims=True).astype(np.float32)


def size_rule(d: Data, T: int) -> np.ndarray:
    P = present(d, T)
    return np.repeat(P.sum(axis=1, keepdims=True).astype(np.float32), d.Y.shape[1], axis=1)


def neighbour_rule(d: Data, T: int) -> np.ndarray:
    """Number of places in the same world sub-region that have the species, ties broken by size."""
    P = present(d, T).astype(np.float32)
    sub = d.subregion_idx
    S = (sub[:, None] == sub[None, :]).astype(np.float32)
    np.fill_diagonal(S, 0.0)
    return P @ S + 1e-3 * size_rule(d, T)


def possibly_native(d: Data, T: int) -> np.ndarray:
    """flag[t, b]: widespread for a long time, yet never recorded anywhere in b's sub-region.

    That pattern usually means the species is native there, so it can never be
    recorded there as a foreign arrival.
    """
    P = present(d, T)
    sub = d.subregion_idx
    n_sub = sub.max() + 1
    in_sub = np.zeros((P.shape[0], n_sub), dtype=bool)
    for s in range(n_sub):
        in_sub[:, s] = P[:, sub == s].any(axis=1)
    wide = P.sum(axis=1) >= C.NATIVE_MIN_REGIONS
    old = np.where(P, d.Y, np.inf).min(axis=1) <= T - C.NATIVE_MIN_AGE
    flag = (wide & old)[:, None] & ~in_sub[:, sub]
    return flag
