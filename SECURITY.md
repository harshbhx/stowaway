# Security

STOWAWAY runs in the browser: no accounts, and the records, the graph and every query stay in your tab. The site is static files on Cloudflare, plus two server routes in one Cloudflare Worker ([`apps/web/worker/`](apps/web/worker)):

- `/api/claude` lets Claude answer on the Ask page and in Ask Pip with the site's own Anthropic key. When you ask Claude, your question and the compact results of the tools it calls go to Anthropic. With your own key, they go from your browser straight to `api.anthropic.com` instead, and the site sees nothing.
- `/api/pulse` keeps a few anonymous counts for the current week: how many lists were opened, which places' lists were opened most, and how many questions Claude answered on the site's key (and how many of those came from the cache). When you open a place's list on the overview or the watch list, the page sends that place's id, at most once a day per place, with no id of any kind. A browser that sends Global Privacy Control or Do Not Track sends nothing. The counts and the cache of Claude's answers live in one Cloudflare KV namespace, bound as `PULSE`.

The Claude route is kept narrow:

- It sends only the site's own system prompt and tools, never the caller's, so the key can't be used for other work.
- It answers same-origin requests only, for two models (Claude Sonnet 5.5 and Haiku 5.5), with at most 60 messages and 400 KB per request and `max_tokens` fixed at 2048.
- It is rate-limited to 20 requests a minute per visitor and 240 a minute for the whole site.
- It logs no question and no answer.
- It caches answers, so a question asked again with the same lookups is answered at once: a successful reply from Anthropic is kept in Cloudflare KV for 7 days, under the SHA-256 of the exact request (the model, the messages, the site's prompt and tools). Anyone who sends that exact request gets that reply; no one can list the cache or read it without the request. A reply from the cache spends nothing on the key, so it isn't charged to the rate limits.
- The key is a Worker secret: it is not in the repo, in GitHub secrets or in the browser bundle.

The pulse route is narrower still:

- It accepts exactly `{"kind":"list","place":<id>}`, for one of the 267 places in the graph, at most 256 bytes, same-origin only, and is rate-limited per visitor with the same binding as Claude.
- It stores one KV key a week holding counts and place ids, nothing else: no IP, user agent, question, cookie or id. The IP is seen only by the rate limiter, which counts in memory for a minute. A week's counts expire eight weeks after their last write.
- Counts are batched in the Worker and written with a read-modify-write (KV has no atomic increment), so a few can be lost when two writes meet: they are a floor, not an exact tally. If KV is missing or fails, the route answers zeros, and the rest of the site doesn't notice.

If you find a security problem (for example in the site's headers, the `/api/claude` or `/api/pulse` routes, the Relate WebAssembly build as we ship it, or the engine page's read-only console), please email bhanushaliharsh434@gmail.com instead of opening a public issue. You'll get a reply within a week.

Problems in Relate itself belong with its maintainers: see [relatedb/relate SECURITY.md](https://github.com/relatedb/relate/blob/main/SECURITY.md).
