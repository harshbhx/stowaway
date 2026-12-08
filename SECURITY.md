# Security

STOWAWAY runs in the browser: no accounts, and the graph and every query stay in your tab. The site is static files on Cloudflare, plus one server route, `/api/claude` (a Cloudflare Worker, [`apps/web/worker/`](apps/web/worker)). It lets Claude answer on the Ask page and in Ask Pip with the site's own Anthropic key. That is the one exception: when you ask Claude, your question and the compact results of the tools it calls go to Anthropic. With your own key, they go from your browser straight to `api.anthropic.com` instead.

The route is kept narrow:

- It sends only the site's own system prompt and tools, never the caller's, so the key can't be used for other work.
- It answers same-origin requests only, for two models (Claude Sonnet 5.5 and Haiku 5.5), with at most 60 messages and 400 KB per request and `max_tokens` fixed at 2048.
- It is rate-limited to 20 requests a minute per visitor and 240 a minute for the whole site.
- It keeps no log of questions or answers.
- The key is a Worker secret: it is not in the repo, in GitHub secrets or in the browser bundle.

If you find a security problem (for example in the site's headers, the `/api/claude` route, the Relate WebAssembly build as we ship it, or the engine page's read-only console), please email bhanushaliharsh434@gmail.com instead of opening a public issue. You'll get a reply within a week.

Problems in Relate itself belong with its maintainers: see [relatedb/relate SECURITY.md](https://github.com/relatedb/relate/blob/main/SECURITY.md).
