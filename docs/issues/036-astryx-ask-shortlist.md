---
number: 36
title: "Ask and the shortlist on Astryx"
labels: [design]
branch: design/048-astryx-ask-shortlist
finding: "Continuing issue 34: Ask used a hand-made chat, step list and question box; the shortlist used hand-made rows"
---

## Done when

- [x] Ask is built from Astryx's chat parts:
  - `ChatMessageList`, `ChatMessage` and `ChatMessageBubble`;
  - `ChatToolCalls`, one call per lookup, with its status, time, row count and the Cypher in its detail;
  - `ChatComposer` with a `ChatComposerInput` labelled "Your question".
- [x] The examples are `ClickableCard`s.
- [x] Who answers, the shortlist and the MCP note sit in the end panel, and under the chat on a phone.
- [x] The shortlist page uses the frame: a `Section` per place with `List` rows, and an `EmptyState` with Pip. It still prints as a one-page briefing, and the print styles know the new frame.
- [x] Empty states in panels use heading level 2.
- [x] The old Ask styles are deleted; only the answer's markdown styles stay.
- [x] Browser tests with axe pass in both colour modes.
