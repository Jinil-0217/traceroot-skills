# traceroot Skills

Skills for adding [traceroot](https://traceroot.ai) tracing and running offline evals with your coding agent, for Python and TypeScript/Node.js.

## Which skill?

- **Add tracing to my app** → `traceroot-instrument-repo` — instruments an existing codebase: auto-instrumentation plus manual spans for agents, tools, and LLM calls.
- **Just show me a trace / verify my setup** → `traceroot-quickstart` — a minimal runnable demo that produces one trace in a couple of minutes.
- **Read my traces and evaluations** → `traceroot-cli` — reads traces, evaluation runs, detector findings, signals, and loop runs from the terminal with the traceroot CLI.
- **Evaluate my LLM app** → `traceroot-eval` — offline evaluations: a dataset of cases, a task, and scorers (including LLM judges), run and reported to traceroot.

## Install

```bash
npx skills add traceroot-ai/traceroot-skills --skill traceroot-instrument-repo
npx skills add traceroot-ai/traceroot-skills --skill traceroot-quickstart
npx skills add traceroot-ai/traceroot-skills --skill traceroot-cli
npx skills add traceroot-ai/traceroot-skills --skill traceroot-eval
```

Or point any coding agent (Claude Code, Codex, Cursor, …) at this repo:

> Install the traceroot AI skill from https://github.com/traceroot-ai/traceroot-skills and use it to add tracing to this application with traceroot following best practices.

In Cursor, install the **traceroot** plugin from the Cursor Marketplace. It adds all four skills and two MCP servers: the traceroot MCP server (`https://mcp.traceroot.ai/mcp`), which reads your project's traces, findings, alerts, datasets and evaluation runs after you sign in, and the traceroot docs MCP server (`https://traceroot.ai/docs/mcp`), which searches the traceroot documentation.

## Prerequisites

A traceroot account ([cloud](https://app.traceroot.ai) or [self-hosted](https://traceroot.ai/docs/developer/self-hosting)) and an API key:

```bash
export TRACEROOT_API_KEY=your-api-key
# Leave TRACEROOT_HOST_URL unset for the cloud. The SDKs already use
# https://app.traceroot.ai. Set it only for a self-hosted instance, to that
# instance's own URL.
# export TRACEROOT_HOST_URL=https://traceroot.example.com
```

Find your API key in the traceroot UI under project settings.

## Manifest

`skills/manifest.json` is the index of the skills in this repository. Each entry names the skill's
directory under `skills/`, a one-line description, short "best for" tags, and whether the traceroot
CLI bundles it:

```json
{
  "name": "traceroot-quickstart",
  "description": "Minimal runnable demo that produces one traceroot trace.",
  "bestFor": ["verifying API keys", "seeing traceroot quickly"],
  "bundledWithCli": true
}
```

All four fields are required. `npm run check:manifest` enforces that, and that every entry names a
directory under `skills/` and every such directory has exactly one entry; CI runs it on every pull
request.

## How consumers get the text

This repository is not an installable package — `package.json` is private and exists only to host
the check above. What it is instead is the single source for every skill's text: a consumer takes a
copy pinned to a commit here rather than resolving a version range.

The [traceroot CLI](https://github.com/traceroot-ai/traceroot-cli) does exactly that. It vendors
every skill whose `bundledWithCli` is `true`, recording the commit it copied from and a SHA-256
per file, and its own CI re-hashes the copy on every pull request — so a hand-edit to the vendored
tree fails there instead of shipping. Moving to newer skill text is a deliberate change to that
recorded commit.

So edit skills here. A copy that disagrees with this repository is a bug in the copy.
