# Python quickstart demo (no external LLM calls)

## Steps

1. Install dependencies: `pip install traceroot python-dotenv`
2. Set `TRACEROOT_API_KEY` in your `.env` file.
3. Create `quickstart.py` with the code below.
4. Run `python quickstart.py` — it prints `trace_id=...`.
5. Verify the printed trace id with the CLI: `traceroot traces get <printed-trace-id> --env-file .env --json` (use `npx -y traceroot-cli@latest` in place of `traceroot` if the CLI is not on PATH). Confirm `quickstart.root` contains its `quickstart.step` child. On `not_found` (exit 4), retry a couple of times over about 10 seconds to allow for ingest. On `auth` (exit 3), or if the CLI is unavailable, open the traceroot UI → Traces and search the printed trace id.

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
