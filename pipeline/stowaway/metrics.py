"""Scoring a ranking against what happened. Pure numpy, no scikit-learn."""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from . import config as C
from .data import Data
from .model import possibly_native, present


def auc(y: np.ndarray, s: np.ndarray) -> float:
    """Area under the ROC curve via ranks (ties get the average rank)."""
    y = y.astype(bool)
    n1, n0 = int(y.sum()), int((~y).sum())
    if n1 == 0 or n0 == 0:
        return float("nan")
    order = np.argsort(s, kind="mergesort")
    ranks = np.empty(len(s), dtype=np.float64)
    sorted_s = s[order]
    i = 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and sorted_s[j + 1] == sorted_s[i]:
            j += 1
        ranks[order[i:j + 1]] = (i + j) / 2.0 + 1.0
        i = j + 1
    return float((ranks[y].sum() - n1 * (n1 + 1) / 2.0) / (n1 * n0))


def candidates(d: Data, T: int, b: int, exclude_native: bool = True) -> np.ndarray:
    """Taxon indices that could be a new first record in place b after T."""
    P = present(d, T)
    ok = P.any(axis=1) & ~P[:, b]
    if exclude_native:
        ok &= ~possibly_native(d, T)[:, b]
    return np.where(ok)[0]


def outcome(d: Data, T: int) -> np.ndarray:
    return (d.Y > T) & (d.Y <= T + C.WINDOW)


def eval_places(d: Data, T: int) -> np.ndarray:
    """The EVAL_PLACES places with the most first records up to T: chosen without looking ahead."""
    n = present(d, T).sum(axis=0)
    return np.argsort(-n, kind="stable")[: C.EVAL_PLACES]


@dataclass
class MethodResult:
    p20: list = field(default_factory=list)
    p100: list = field(default_factory=list)
    auc: list = field(default_factory=list)
    hits20: int = 0
    hits100: int = 0

    def summary(self) -> dict:
        return {"p20": float(np.mean(self.p20)) * 100, "p100": float(np.mean(self.p100)) * 100,
                "auc": float(np.nanmean(self.auc)), "hits20": self.hits20, "hits100": self.hits100,
                "places": len(self.p20)}


def evaluate(d: Data, T: int, scores: dict[str, np.ndarray], exclude_native: bool = True) -> dict:
    out = outcome(d, T)
    res = {k: MethodResult() for k in scores}
    chance, arrivals, used = [], 0, []
    for b in eval_places(d, T):
        idx = candidates(d, T, b, exclude_native)
        y = out[idx, b]
        if y.sum() < C.MIN_ARRIVALS:
            continue
        used.append(int(b))
        arrivals += int(y.sum())
        chance.append(float(y.mean()))
        for name, S in scores.items():
            s = S[idx, b]
            order = np.argsort(-s, kind="stable")
            res[name].p20.append(float(y[order[:20]].mean()))
            res[name].p100.append(float(y[order[:100]].mean()))
            res[name].hits20 += int(y[order[:20]].sum())
            res[name].hits100 += int(y[order[:100]].sum())
            res[name].auc.append(auc(y, s))
    return {
        "year": T, "window": [T + 1, T + C.WINDOW], "places": used, "arrivals": arrivals,
        "chance_per_100": float(np.mean(chance)) * 100 if chance else float("nan"),
        "methods": {k: v.summary() for k, v in res.items()},
    }
