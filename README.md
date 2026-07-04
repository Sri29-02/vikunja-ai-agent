# Vikunja AI Task Agent

A small CLI that uses Claude to manage tasks in a local [Vikunja](https://vikunja.io)
instance. The AI reasoning runs through your existing **Claude Code login**
(via `claude -p` headless mode) — no separate Anthropic API key required.

## Setup

1. Vikunja running locally (`docker compose up -d`) at `http://localhost:3456`.
2. Put your API token in `.env` (get one in Vikunja → Settings → API Tokens):
   ```
   VIKUNJA_TOKEN=tk_xxx
   VIKUNJA_API_URL=http://localhost:3456/api/v1
   ```
3. `claude` CLI installed and logged in (`claude` interactive at least once).

Test the connection:
```bash
node --env-file=.env test-connection.mjs
```

## Commands

```bash
# 1. Brain-dump → extract, prioritize, and label tasks
./agent dump "messy free-form notes..."      # add --dry-run to preview only

# 2. Goal breakdown → subtasks with due dates leading up to a deadline
./agent goal "big goal" --by "in 2 weeks"    # --by sunday | 2026-08-01 | ...

# 3. Daily plan → pick the top 3 open tasks for today, with reasoning
#    (also tags those 3 with a #today label, clearing it from the previous picks)
./agent today

# Wipe all Inbox tasks + labels (for rehearsing the demo cleanly)
./agent reset            # asks to confirm; add --yes to skip, --keep-labels to keep labels
```

## Live demo

`./demo.sh` runs a paced, 3-act story (brain-dump → goal breakdown → daily plan).
It auto-resets first, then waits for you to press Enter between acts so you can
narrate and switch to your Vikunja browser tab to watch tasks appear live.

```bash
./demo.sh          # run the full ~3-minute demo
./demo.sh reset    # just wipe demo tasks
```

## How it works

- `src/claude.mjs` — shells out to `claude -p --output-format json`, feeding the
  prompt on stdin and parsing the model's JSON reply out of the envelope.
- `src/vikunja.mjs` — thin REST client (projects, tasks, labels, subtask links).
- `src/dump.mjs`, `src/goal.mjs`, `src/today.mjs` — one file per feature.
- `agent` / `src/cli.mjs` — launcher + argument dispatch. `.env` is auto-loaded.

## Note on Vikunja IDs

Vikunja tasks have both a global `id` (used in `/tasks/{id}` API paths) and a
per-project `identifier` (`#N`, shown in the UI). After any deletion these
**diverge** — `#11` is not necessarily task id 11. Always resolve the global
`id` before calling `/tasks/{id}`.
