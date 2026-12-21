# TypeScript quickstart demo (no external LLM calls)

## Steps

1. Install dependencies: `npm install @traceroot-ai/traceroot dotenv`
2. Set `TRACEROOT_API_KEY` in your `.env` file.
3. Create `quickstart.mts` with the code below.
4. Run `npx -y tsx quickstart.mts` — it prints `traceId=...`. Run the demo and the step 5 lookup in a shell where the settings in `.env` are the ones the demo actually uses: `dotenv/config` does not override `TRACEROOT_API_KEY` or `TRACEROOT_HOST_URL` already exported in your shell, while the CLI's `--env-file` prefers the file, so a mismatch can send the lookup to a different project or instance than the demo exported to. Unset any stale exported values (or make them match `.env`) before running both steps.
5. Verify the printed trace id with the CLI: `traceroot traces get <printed-trace-id> --env-file .env --json` (use `npx -y traceroot-cli@latest` in place of `traceroot` if the CLI is not on PATH). Confirm `quickstart.root` contains its `quickstart.step` child. On `not_found` (exit 4), retry a couple of times over about 10 seconds to allow for ingest; if the trace is still missing after the last retry, give the user the printed trace id, say that delivery is unconfirmed, and have them search that id in the traceroot UI → Traces, then continue to step 6 of the quickstart skill. On a network error (exit 5), retry the lookup once; if it still fails, give the user the printed trace id, say that delivery is unconfirmed, and have them search that id in the traceroot UI → Traces. On `auth` (exit 3), or if the CLI is unavailable, give the user the printed trace id, say that delivery is unconfirmed, and have them search that id in the traceroot UI → Traces.

## quickstart.mts

```typescript
import 'dotenv/config';
import { TraceRoot, observe, getCurrentTraceId } from '@traceroot-ai/traceroot';

// Reads TRACEROOT_API_KEY from env automatically.
// instrumentModules: {} disables auto-instrumentation — this demo only uses manual spans.
TraceRoot.initialize({ instrumentModules: {} });

async function step() {
  return await observe({ name: 'quickstart.step', type: 'span' }, async () => {
    return { answer: 42 };
  });
}

async function main() {
  return await observe({ name: 'quickstart.root', type: 'agent' }, async () => {
    const result = { result: await step() };
    console.log(`traceId=${getCurrentTraceId()}`); // verify this with the traceroot CLI (step 5)
    return result;
  });
}

try {
  await main();
} finally {
  await TraceRoot.flush().catch(() => {
    console.warn('TraceRoot flush failed. Check the project key, tracing endpoint and exporter logs.');
    process.exitCode = 1;
  });
}
```

## Notes

- The demo sets exit code 1 if the final `TraceRoot.flush()` rejects. An export already running in the background can fail after that call resolves and leave the exit code at 0. Look up the printed trace ID in step 5 and verify both `quickstart.root` and its `quickstart.step` child to confirm delivery.
- `instrumentModules: {}` disables auto-instrumentation; this demo only uses manual `observe()` spans.
- `observe()` is a function wrapper (not a decorator): pass options and an async callback.
- To target a self-hosted instance, set `TRACEROOT_HOST_URL` in `.env`.
