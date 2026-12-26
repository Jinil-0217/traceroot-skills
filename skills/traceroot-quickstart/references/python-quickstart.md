# Python quickstart demo (no external LLM calls)

## Steps

1. Install dependencies: `pip install traceroot python-dotenv`
2. Set `TRACEROOT_API_KEY` in your `.env` file.
3. Create `quickstart.py` with the code below.
4. Run `python quickstart.py` — it prints `trace_id=...`. Run the demo and the step 5 lookup in a shell where the settings in `.env` are the ones the demo actually uses: `load_dotenv()` does not override `TRACEROOT_API_KEY` or `TRACEROOT_HOST_URL` already exported in your shell, while the CLI's `--env-file` prefers the file, so a mismatch can send the lookup to a different project or instance than the demo exported to. Unset any stale exported values (or make them match `.env`) before running both steps.
5. Verify the printed trace id with the CLI: `traceroot traces get <printed-trace-id> --env-file .env --json` (use `npx -y traceroot-cli@latest` in place of `traceroot` if the CLI is not on PATH). Confirm `quickstart.root` contains its `quickstart.step` child. On `not_found` (exit 4), retry a couple of times over about 10 seconds to allow for ingest; if the trace is still missing after the last retry, give the user the printed trace id, say that delivery is unconfirmed, and have them search that id in the traceroot UI → Traces, then continue to step 6 of the quickstart skill. On a network error (exit 5), retry the lookup once; if it still fails, give the user the printed trace id, say that delivery is unconfirmed, and have them search that id in the traceroot UI → Traces. On `auth` (exit 3), or if the CLI is unavailable, give the user the printed trace id, say that delivery is unconfirmed, and have them search that id in the traceroot UI → Traces.

## quickstart.py

```python
from dotenv import load_dotenv
load_dotenv()

import traceroot
from traceroot import observe, get_current_trace_id

# Reads TRACEROOT_API_KEY from env automatically
traceroot.initialize(integrations=[])

@observe(name="quickstart.step", type="span")
def step():
    return {"answer": 42}

@observe(name="quickstart.root", type="agent")
def main():
    result = {"result": step()}
    print(f"trace_id={get_current_trace_id()}")  # verify this with the traceroot CLI (step 5)
    return result

if __name__ == "__main__":
    main()
    traceroot.flush()  # required in short-lived scripts
```

## Notes

- `traceroot.flush()` is required at the end of scripts — without it, spans may not be exported before the process exits.
- `integrations=[]` disables auto-instrumentation; this demo only uses manual `@observe` spans.
- To target a self-hosted instance, set `TRACEROOT_HOST_URL` in `.env`.
