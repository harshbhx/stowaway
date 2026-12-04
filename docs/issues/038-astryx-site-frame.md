---
number: 38
title: "The site's frame, start page and judges' page on Astryx"
labels: [design]
branch: design/052-astryx-site-frame
finding: "After issue 37 the site's header, footer, the sidebar's status, the start page's tiles, steps, glossary and questions, the judges' page and the stat tiles were still hand-made, and headline sizes lived in CSS classes"
---

## Done when

- [x] The site's header is Astryx `TopNav` (`TopNavHeading`, `TopNavItem`), with an Astryx `MobileNav` drawer under 860 px
- [x] The footer is Astryx `Text` and `Link`; the sidebar uses `SideNavHeading`, `SideNavItem`, a `Badge` for the shortlist count and a muted `Card` with a `StatusDot` for the graph's status
- [x] The theme carries the brand's display sizes (fluid, the same on touch screens); every headline is an Astryx `Heading`
- [x] Start page: section heads are `SiteHead`; steps, audiences and the closing band are `Card`s; the journey is `ClickableCard`s; the glossary is a `MetadataList`; the questions are a `CollapsibleGroup` with dividers
- [x] Judges' page: tiles and criteria are `Card`s in a `Grid`, the command is a `CodeBlock`, the Relate ledger a `Table`
- [x] `Stats` are `Card`s in a `Grid`; the "seen one" box is a `Card`; the not-found page is Astryx
- [x] Dead CSS for the replaced parts is deleted
- [x] The header's `backdrop-filter` survives the build
- [x] Browser tests with axe pass in both colour modes, and the phone menu test uses the drawer
