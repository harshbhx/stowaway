---
number: 39
title: "The engine room and the scorecard on Astryx"
labels: [design]
branch: design/054-astryx-engine-scorecard
finding: "After issue 38, the engine room's console, controls and hash, and the scorecard's two-column and three-column layouts and hashes, were still hand-made"
---

## Done when

- [x] A published hash is `Hash` in `ui/kit.tsx`: an Astryx `CodeBlock`, wrapped, with a copy button (the store on the engine room, PREREG.md on the scorecard)
- [x] The console is an Astryx `TextArea` (label "Cypher query", visually hidden), set in the code font
- [x] The engine room's controls are an Astryx `Grid`; the live graph and the watch list's graph view sit in `Card`s; example titles are `Heading`s
- [x] The scorecard's `.proof`, `.cols-2` and `.cols-3` layouts are Astryx `Grid`s with `VStack`s; their CSS is deleted
- [x] Browser tests for the engine room, scorecard and phone widths pass
