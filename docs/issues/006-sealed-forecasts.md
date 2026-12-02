---
number: 6
title: "Seal the forecasts for 2024 to 2033"
labels: [feature,evaluation]
branch: feat/006-sealed-forecasts
finding: "B7"
---

## Problem

A back-test looks backwards. Nothing on record lets anyone check STOWAWAY's forward claims later.

## Done when

- [ ] `results/forecasts-2023.json`: the top 20 per place and group as of 2023, from the committed store
- [ ] Its SHA-256 printed in the README and the docs
- [ ] A script re-derives the file from the store and fails if it differs

Red-team finding: B7 in [docs/REDTEAM.md](../REDTEAM.md).
