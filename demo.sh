#!/usr/bin/env bash
#
# 3-minute live demo of the Vikunja AI task agent.
#
#   ./demo.sh          run the full 3-act story
#   ./demo.sh reset    just wipe demo tasks (no demo)
#
# Presenter tip: have your Vikunja Inbox open in a browser tab. After each act,
# switch to it and refresh — the tasks appear live. Each pause waits for you to
# press Enter, so you control the pacing.

set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENT="$DIR/agent"

# --- pretty helpers -----------------------------------------------------------
if [ -t 1 ]; then
  B=$'\033[1m'; DIM=$'\033[2m'; CY=$'\033[36m'; GR=$'\033[32m'
  YE=$'\033[33m'; MA=$'\033[35m'; R=$'\033[0m'
else
  B=""; DIM=""; CY=""; GR=""; YE=""; MA=""; R=""
fi

rule() { printf '%s\n' "${DIM}────────────────────────────────────────────────────────${R}"; }
pause() { printf '\n%s' "${DIM}▶ press Enter to $1${R} "; read -r _; }
say()   { printf '%s\n' "$1"; }

# --- reset-only shortcut ------------------------------------------------------
if [ "${1:-}" = "reset" ]; then
  "$AGENT" reset --yes
  exit 0
fi

# --- clean slate --------------------------------------------------------------
clear
printf '%s\n\n' "${B}🗓️  AI Task Agent — live demo${R}"
say "${DIM}Cleaning up any leftovers from the last rehearsal…${R}"
"$AGENT" reset --yes >/dev/null 2>&1 || true
say "${GR}✓ clean slate${R}"
pause "begin"

# =============================================================================
# ACT 1 — Brain-dump
# =============================================================================
clear
printf '%s\n' "${B}Act 1 — The Brain-Dump${R}  ${DIM}(my head at 11pm)${R}"
rule
BRAINDUMP="ok brain officially full. the investor demo is FRIDAY and my slides \
are currently three memes and a prayer. the office plant is extremely dead, RIP \
Greg. i have to reply to my landlord before he evicts me over the 'mysterious \
ceiling situation'. we're out of oat milk and i am not an animal. book a dentist \
appt, the twinge is now A Situation. mom texted 'call me' two days ago which is \
either nothing or Everything. renew the domain before some crypto bro squats it. \
and yes i will 'start meditating' lol."

say "${DIM}I paste this straight from my notes app:${R}"
printf '%s\n' "${CY}\"${BRAINDUMP}\"${R}" | fold -s -w 72
pause "let the agent sort my life out"
say ""
"$AGENT" dump "$BRAINDUMP"
say ""
say "${YE}→ Switch to Vikunja and refresh — they're all there, prioritized & labeled.${R}"
pause "continue to Act 2"

# =============================================================================
# ACT 2 — Goal breakdown
# =============================================================================
clear
printf '%s\n' "${B}Act 2 — One Big Scary Goal${R}"
rule
GOAL="Throw an unforgettable launch party for 50 people"
say "${DIM}One line in, a dated plan out:${R}"
printf '  %s\n' "${CY}agent goal \"${GOAL}\" --by \"in 3 weeks\"${R}"
pause "break it down"
say ""
"$AGENT" goal "$GOAL" --by "in 3 weeks"
say ""
say "${YE}→ In Vikunja it's one parent task with subtasks nested underneath,${R}"
say "${YE}  each with its own due date marching toward the deadline.${R}"
pause "continue to Act 3"

# =============================================================================
# ACT 3 — Daily plan
# =============================================================================
clear
printf '%s\n' "${B}Act 3 — \"So what do I actually do today?\"${R}"
rule
say "${DIM}Everything's in Vikunja now. I ask the agent to focus me:${R}"
printf '  %s\n' "${CY}agent today${R}"
pause "pick my top 3"
say ""
"$AGENT" today
say ""
rule
printf '%s\n' "${B}${GR}That's the whole loop:${R} messy thoughts → organized tasks → a plan for today."
printf '%s\n' "${DIM}All reasoning ran on my own Claude Code login — no API keys, no data leaving my machine.${R}"
say ""
