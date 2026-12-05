---
number: 43
title: "A shared list's link previews its own list"
labels: [feature]
branch: feat/062-share-previews
finding: "Every shared link showed the same general card, whatever list it opened, because link previews are drawn by crawlers that run no script and the app is one page"
---

## Done when

- [x] One card per place (1200 x 630), drawn from the sealed forecast's top three by everyday name, with the place on the site's dotted map: `pnpm --filter @stowaway/web cards`, committed in `apps/web/public/og/`
- [x] A static page per place, `/s/<id>`, written at build time, carries that card and words in its meta tags and sends a visitor on to the list (no server: D46)
- [x] The overview's **Copy link**, and the watch list's for today's list of all species, copy the `/s/<id>` link; other lists keep their full address
- [x] Unit tests: the words agree with quick.json and the sealed file's hash, every place with a list has a page, quoting is escaped
- [x] Browser tests: `/s/80` previews Spain's list and opens it; the overview's Copy link copies a `/s/<id>` link
