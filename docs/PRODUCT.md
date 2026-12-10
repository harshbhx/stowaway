# What STOWAWAY does, and for whom

The README's sections on the live site, the problem, who it is for, every page and the screenshots, in full. [Back to the README](../README.md).

## Try it on the live site

| | |
| --- | --- |
| **Open the site** | [stowaway.byharsh.cv](https://stowaway.byharsh.cv). No install, no account, no key. The graph builds in your tab |
| **Check the result** | `pip install -e pipeline && stowaway verify`. It re-runs the registered test in Relate from the committed files: 16 checks, no download ([details](REPRODUCE.md#verify-in-about-a-minute)) |
| **Use it from your agent** | `pnpm install && pnpm build:mcp`, then add `node apps/web/dist-mcp/main.js` to Claude Desktop, Cursor or Claude Code ([details](AGENT.md#give-your-own-agent-the-tools-over-mcp)) |

### The 60-second judge tour

1. Open [stowaway.byharsh.cv](https://stowaway.byharsh.cv), pick a country and open its list. It shows the sealed forecast at once, then Relate's live answer from the graph in your tab. (The first visit builds the graph: about 10 to 40 seconds, depending on the computer.)
2. Open [Spain's insect list as of 2000](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects). The Asian tiger mosquito is first.
3. Press **Reveal**. 4 of the top 20 were first recorded in Spain by 2010, against 3 for each simple rule, and the mosquito is marked **Arrived 2004**. Switch to **Graph** to see the Relate pattern behind the list.
4. On [Ask](https://stowaway.byharsh.cv/ask), ask *Why is the Asian tiger mosquito on Spain's list in 2000?* and open the trace: every lookup, with its Cypher. [The agent's trail](https://stowaway.byharsh.cv/trail) reads those lookups back from the graph.
5. [For judges](https://stowaway.byharsh.cv/judges) takes the criteria one by one, with the architecture and every Relate feature in use.

Then run `stowaway verify` ([how](REPRODUCE.md#verify-in-about-a-minute)) to check the headline yourself. [`JUDGE.md`](../JUDGE.md) is the same tour on one page, with the expected output and every headline number mapped to its file and command.

## The problem, and who it's for

**In 2004 the Asian tiger mosquito, which can carry dengue, was found in Spain for the first time. Give STOWAWAY only the records up to 2000, and it puts that mosquito first on Spain's insect watch list.**

Invasive species cost the world more than $423 billion in 2019 ([IPBES 2023](https://www.ipbes.net/ias)), and the cheapest place to stop one is before it settles. So every season, plant-protection officers, port inspectors and farm advisers choose a few foreign species to watch for out of tens of thousands. A useful watch list is **short, ranked and explained**: an officer has to know not just *what* to look for, but *why this one*.

STOWAWAY answers one question:

> **Given everything recorded up to a year, which foreign species are most likely to be recorded in this place in the next ten years, and why?**

| Who | What they get |
| --- | --- |
| Biosecurity and plant-protection officers | A ranked shortlist for their country, with the routes behind every name, as CSV or a one-page printed briefing |
| Farm advisers and extension staff | What is one step away, in plain words, with common names |
| Students and researchers | An open graph, every query, and an honest back-test they can rerun |
| AI agents | Grounded answers from a sealed graph over MCP, unable to peek at the future |

Species don't spread at random. They move along trade and travel routes, and places that keep sending species to each other tend to keep doing it. So the question is a three-step, time-ordered path through a graph: *species → places it is already in → routes into your place*. A flat "where is this species" table can't answer it. You need the hop through the places, and you need time on every edge, so that a list made "as of 2000" knows nothing after 2000.

## What it does

![The start page's story, scrolling from the first screen to the pinned Spain 2000 board: the clock counts the records the graph can see up to 2000, the Asian tiger mosquito comes out first, then the clock runs on to 2004 and it is marked Arrived 2004, with 2 of the 5 recorded by 2010](media/gif/story.gif)

![Spain's insect list as of 2000: pressing Reveal 2001 to 2010 shows 4 of the 20 were first recorded in Spain within ten years, against 3 for each simple rule, and marks each species Arrived or Not recorded](media/gif/reveal.gif)

![Spain's insect list as of 2000, revealed: 4 of the top 20 were first recorded within ten years, against 3 for each simple rule; the Asian tiger mosquito is marked Arrived 2004 and its panel says why it was on the list](media/watch-reveal.png)

<sub>Spain's insect list as of 2000, revealed. The mosquito sits on five routes into Spain; it was first recorded there in 2004.</sub>

- **A ranked watch list for any of 267 places,** today or as of 1980, 1990, 2000 or 2010, for all species or for plants, insects or the rest. Every name carries its routes: which places it is already in, how strong each route into yours is, and since when.
- **It grades itself.** On a past list, **Reveal** marks what really arrived in the next ten years, next to both simple rules. Today's lists set aside species [GBIF](https://www.gbif.org) already holds records of in that country, and say how many. Today's top 20 for every place are [sealed with a hash](RESULTS.md#sealed-forecasts), to be graded in the 2030s.
- **An agent that shows its work.** Ask in plain words. Ask STOWAWAY answers with 14 tools that are Relate queries, shows every lookup with its Cypher, and keeps each lookup in the graph. It answers with no key (a built-in planner) or with Claude, and the same tools run as an MCP server for your own agent.
- **For people with no science background.** The first time you open a page of the app, **Pip**, a beetle who crossed the world hidden in cargo, says what it shows and one thing to try, then waits, folded. Words that may be new carry an (i), everyday names come before scientific ones, and the track record is counted in plain numbers ("about 6 in every 100 species named"). Select any word and press **Ask Pip** to have it explained. It works on a phone, and every page passes axe at WCAG 2.2 AA in dark and light.

Nothing to install, no account, no key: the graph loads into your tab, and the records and everything you do stay there. The only things sent are which place's list you open (anonymous, at most once a day per place, and nothing at all if your browser sends Global Privacy Control or Do Not Track) and, if you ask Claude, your question, which goes to Anthropic. [More](ARCHITECTURE.md#what-leaves-your-tab).

| Page | What it does |
| --- | --- |
| [Start page](https://stowaway.byharsh.cv) | The question, and your country's answer on the first screen: its top species from the sealed forecast at once, then Relate's live answer. How it works, the track record, what visitors opened this week, and plain answers, for anyone |
| [Overview](https://stowaway.byharsh.cv/dashboard) | The app's home for your place (picked once, remembered): the answer in a sentence, how the method did there last time (in squares), the top 10 to watch with where each would come from and a **Why?** for each, a map of routes, a question for the agent, what to do if you see one |
| [Map of routes](https://stowaway.byharsh.cv/map) | Every route into your place on real country shapes, shaded in five named classes by how much each place contributes to your watch list (the list's score, split by the place each species is already in), with the ten largest drawn. A single route learned from few records can look strong by chance (for Germany, Belarus insects: 2 of 2), so such routes are marked "few records". Zoom, pan, pick a country or a row for its route in sentences ("2 of 48 plants found in New Caledonia…"). The stepping-stone places species pass through |
| [Watch list](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects) | Any place, year and species group. Pick a species for why it is on the list: its routes in numbers, its journey so far, a what-if, and species that spread like it. Press **Reveal** to see what really arrived, next to both simple rules; switch to **Graph** for the Relate graph behind the list; download as CSV or copy a link (a link to today's list previews that place's own top three wherever it is shared) |
| [Today, checked against GBIF](https://stowaway.byharsh.cv/watch?place=67&year=2023&group=all) | Today's lists set aside species GBIF already holds records of in that country, and say how many |
| [Follow a species](https://stowaway.byharsh.cv/species) | Search by everyday or scientific name (the species people mean comes first) and see where one species is likely to turn up next (the weaker view; the page says so) |
| [Ask](https://stowaway.byharsh.cv/ask) | The agent: ask in plain words, see every lookup it made, let it act |
| [Agent's trail](https://stowaway.byharsh.cv/trail) | Every lookup the agent made in your browser and every answer, kept in the graph and read back with Cypher: each answer drawn with the lookups behind it and the places and species they touched, how often each tool ran, acted or was refused, and what was looked at most. Kept between visits; only you can clear it |
| [Shortlist](https://stowaway.byharsh.cv/shortlist) | The species you saved, by place: a CSV, or a one-page printed briefing with the date, the source and who to tell. Kept in your browser |
| [For judges](https://stowaway.byharsh.cv/judges) | The criteria one by one, the one-command check, the architecture, the test and every Relate feature in use |
| [Scorecard](https://stowaway.byharsh.cv/scorecard) | The registered test, every capsule, the stress tests, where it fails, and the sealed forecasts |
| [Engine room](https://stowaway.byharsh.cv/engine) | The live schema, the graph behind one list, every query (runnable), and a read-only Cypher console on the graph in your tab |
| [Docs](https://stowaway.byharsh.cv/docs/) | A user guide for newcomers, and the model, architecture, data, results and limits in full |

On a phone, the app's panels become sheets, the links move into a menu, and wide tables and drawings scroll in their own box.

## More screenshots

<table>
  <tr>
    <td width="50%"><img src="media/landing.png" alt="The start page: the question, a place picker, and the country's list on the first screen"></td>
    <td width="50%"><img src="media/dashboard.png" alt="The overview for India: Pip's note, the answer in a sentence, last time's record as squares, three counts, the top ten with where each would come from, and a map of the routes in"></td>
  </tr>
  <tr>
    <td>The start page: the question, and your country's list on the first screen</td>
    <td>The overview: your place at a glance</td>
  </tr>
  <tr>
    <td><img src="media/map.png" alt="The map of routes into India on real country shapes, shaded in five classes from very weak to very strong, with the route from New Caledonia opened in the side panel and explained in sentences, one per species group"></td>
    <td><img src="media/species.png" alt="Follow a species: the Asian tiger mosquito as of 2000, the places it was recorded in and the routes it could take on a world map, with the routes into Puerto Rico, its most likely next place, listed beside it"></td>
  </tr>
  <tr>
    <td>The map of routes: pick a country to see its route</td>
    <td>Follow a species: where the Asian tiger mosquito could go next, as of 2000</td>
  </tr>
  <tr>
    <td><img src="media/today-gbif.png" alt="Germany's list today: 13 species GBIF already holds records of are set aside, and the American grapevine leafhopper tops what is left, each row marked GBIF: none in Germany"></td>
    <td><img src="media/story.png" alt="How a species reaches the list, step by step on the judges' page: 267 places keep records of foreign species, drawn as dots on a world map"></td>
  </tr>
  <tr>
    <td>Today's list, checked against GBIF</td>
    <td>How a species reaches the list, step by step</td>
  </tr>
  <tr>
    <td><img src="media/scorecard.png" alt="The scorecard: hits per 100 picks for lists made with records up to 1990 and 2000, the route graph against both rules in squares, each rule's check, and the SHA-256 of PREREG.md"></td>
    <td><img src="media/engine.png" alt="The engine room: the watch-list query in Cypher with a Run it button, after the graph behind Spain's list"></td>
  </tr>
  <tr>
    <td>The scorecard: the registered test, with the pre-registration's hash</td>
    <td>The engine room: schema, queries, console</td>
  </tr>
  <tr>
    <td><img src="media/judges.png" alt="The judges' page: check the result in about a minute with one command, then cards for the LLM features, where to look first, agents and honesty"></td>
    <td><img src="media/phone.png" width="240" alt="The overview for India on a phone: the app's menu button, Pip's note and the answer in a sentence"></td>
  </tr>
  <tr>
    <td>For judges: the one-command check, and where to look first</td>
    <td>On a phone</td>
  </tr>
</table>

## Use it in your own tools

Two things a biosecurity team can take away today, with no account and nothing collected about you.

**A feed of early signals, per country.** Every place has an Atom feed of the early signals above (a sealed-forecast species with a GBIF record dated 2024 or later in that country), newest first: `https://stowaway.byharsh.cv/feeds/<place id>.xml`, and `https://stowaway.byharsh.cv/feeds/all.xml` for every place. For example, the United Arab Emirates is [`/feeds/10.xml`](https://stowaway.byharsh.cv/feeds/10.xml). Each entry gives the species (scientific and common name), the country, the date of the GBIF record with a link to GBIF's occurrence search, the species' rank on the sealed list, and a link back to its page on the site; each says that an early signal is not a confirmation. The Worker builds the feed from the value the daily job already keeps in KV and the edge keeps it for an hour. It writes nothing, sets no cookie and needs no key. On the watch list and the overview, **Follow this list** copies the address for your feed reader, and each place's page advertises its feed in the page head.

**A checklist in Darwin Core terms.** On a watch list or the overview, **Checklist (Darwin Core)** downloads the list as a CSV a national alien-species checklist (GRIIS and similar) can be opened next to: `taxonID`, `scientificName`, `vernacularName`, `taxonConceptID` (the species' GBIF page, where there is a key), `locality`, `countryCode`, then `occurrenceStatus`, `stowawayRank`, `stowawayScore`, `listYear`, `listGroup`, `possiblyNative`, `basis` and `references`. These are forecasts, not records, so `occurrenceStatus` is `absent` on every row, `basis` reads "forecast: not yet recorded here", and `establishmentMeans` is deliberately not written. The graph's species carry no kingdom, class, order or family, so those columns are left out rather than filled in.

```csv
taxonID,scientificName,vernacularName,taxonConceptID,locality,countryCode,occurrenceStatus,stowawayRank,stowawayScore,listYear,listGroup,possiblyNative,basis,references
stowaway:6178,Aedes albopictus,Asian tiger mosquito,https://www.gbif.org/species/1651430,United Arab Emirates,AE,absent,1,0.1235,2023,Insects,false,forecast: not yet recorded here,https://stowaway.byharsh.cv/watch?place=10&year=2023&group=insects
```
