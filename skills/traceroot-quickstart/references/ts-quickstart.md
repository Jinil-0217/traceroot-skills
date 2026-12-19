# TypeScript quickstart demo (no external LLM calls)

## Steps

1. Install dependencies: `npm install @traceroot-ai/traceroot dotenv`
2. Set `TRACEROOT_API_KEY` in your `.env` file.
3. Create `quickstart.ts` with the code below.
4. Run `npx tsx quickstart.ts` — it prints `traceId=...`.
5. Verify the printed trace id with the CLI: `traceroot traces get <printed-trace-id> --env-file .env --json` (use `npx -y traceroot-cli@latest` in place of `traceroot` if the CLI is not on PATH). Confirm `quickstart.root` contains its `quickstart.step` child. On `not_found` (exit 4), retry a couple of times over about 10 seconds to allow for ingest. On `auth` (exit 3), or if the CLI is unavailable, open the traceroot UI → Traces and search the printed trace id.

## quickstart.ts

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

await main();
await TraceRoot.flush(); // required in short-lived scripts
```

## Notes

- `await TraceRoot.flush()` is required at the end of scripts — without it, spans may not be exported before the process exits. Use `flush()` rather than `shutdown()`: both are available, but `shutdown()` also stops tracing for the rest of the process.
- `instrumentModules: {}` disables auto-instrumentation; this demo only uses manual `observe()` spans.
- `observe()` is a function wrapper (not a decorator); pass options and an async callback.
- To target a self-hosted instance, set `TRACEROOT_HOST_URL` in `.env`.
