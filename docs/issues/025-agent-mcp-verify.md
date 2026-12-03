---
number: 25
title: "Ask STOWAWAY: an agent with tools on the graph, an MCP server, an instant answer, and one-command verification"
labels: [feature,agent,relate,docs]
branch: feat/025-agent-mcp-verify
finding: "A14, A15, A16, A17, A18, B16, B17, C16, C17"
---

## Problem

The hackathon's theme is agents that understand how data connects, and STOWAWAY was a website. Its first answer took about 20 seconds on a first visit, there was no single command to check the result, and an agent visiting the site had little to go on.

## Done when

- [x] An agent page answers questions in plain words, lists each step and the Relate queries behind it, and can act (what-if in one transaction, shortlist, CSV, links)
- [x] It works without a key (built-in planner) and with the visitor's own Anthropic key (Claude), with provider, model and key field stated
- [x] The same tools run as an MCP server, tested through a real MCP client
- [x] The landing page answers for the visitor's country in under a second and confirms it with Relate
- [x] `stowaway verify` re-runs the registered test from committed files
- [x] llms.txt, AGENTS.md and an Agents docs page
- [x] Tests: tools and planner on the real graph, Claude's loop in a browser against a stubbed API, the MCP server, the landing board, the verifier
