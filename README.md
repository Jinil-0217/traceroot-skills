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

The direct installer can install every skill listed in this repository. In traceroot CLI 0.11.0,
`traceroot skills list` and `traceroot skills install` use the two skills packaged with that
release, `traceroot-instrument-repo` and `traceroot-quickstart`. Use the direct installer above
for the full catalog with that CLI version.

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

All four fields are required. Every entry on `main` belongs to the public catalog, including
entries with `bundledWithCli: false`. The flag selects candidates for a CLI release's offline
package. An installed CLI's bundled contents depend on its release.

### Publishing a skill

Add the manifest entry and its `skills/<name>/` directory in the same change. The directory is
the installation unit. Its `SKILL.md` declares a matching YAML `name` and nonempty `description`.
Include references, examples and other files needed by the workflow inside that directory.
Consumers that follow this catalog resolve the commit of `main`, then read the manifest and skill
files from that commit. Merging a change makes it available for discovery there. Refreshing files
already installed by an agent requires a new install.

- Use lowercase letters, digits and single hyphens in skill names, up to 64 characters. File
  and directory names within the skill can use ASCII letters, numbers, underscores, hyphens
  and dots, up to 100 characters per segment. Skip leading or trailing dots, reserved device
  names, symbolic links and names differing only by letter case.
- Use relative Markdown links or reference definitions for bundled files. Destinations resolve
  relative to the Markdown file. Inline code paths such as `references/guide.md` resolve from
  the skill root. Use the exact filename and include a fragment when linking to a section.
- Keep the manifest, each `SKILL.md` and linked files in the Git archive. The direct
  installer skips `metadata.json` and the directories `__pycache__` and `__pypackages__`,
  so choose another location for files the skill links to.
- Keep the manifest and each skill file within 1 MiB. For whole-repository archive consumers,
  CI checks a source budget of 4 MiB of tracked files, 1,024 files and directories in total,
  and 240 bytes per repository-relative path. This leaves room for tar headers and compression
  in a consumer that accepts 8 MiB compressed, 16 MiB decompressed and 4,096 archive entries.

Stage catalog additions and changes to `.gitattributes` before checking locally. Run `npm ci`
and `npm run check:manifest` from a Git checkout. The checker uses `git archive` and `tar` to
list the staged skill files as they will ship. CI also exercises the checker against disposable
catalog changes.
