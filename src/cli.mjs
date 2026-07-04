// CLI entrypoint for the Vikunja AI task agent.
//
// Loads .env, parses the subcommand, and dispatches.
// Usage:
//   agent dump "messy notes..."   [--dry-run]
//   agent goal "big goal"  --by sunday   (coming soon)
//   agent today                          (coming soon)

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Load .env sitting next to the project root (one level up from src/).
const here = dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(join(here, "..", ".env"));
} catch {
  // No .env file — the Vikunja client will surface a clear error if the
  // token is actually needed.
}

const { runDump } = await import("./dump.mjs");
const { runGoal } = await import("./goal.mjs");
const { runToday } = await import("./today.mjs");
const { runReset } = await import("./reset.mjs");

function parseFlags(args) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--dry-run") flags.dryRun = true;
    else if (a === "--yes" || a === "-y") flags.yes = true;
    else if (a === "--keep-labels") flags.keepLabels = true;
    else if (a === "--by") flags.by = args[++i];
    else if (a.startsWith("--by=")) flags.by = a.slice(5);
    else positional.push(a);
  }
  return { flags, positional };
}

function usage() {
  console.log(`Vikunja AI task agent

Usage:
  agent dump "<messy free-form notes>" [--dry-run]
      Extract, prioritize, and label tasks, then create them.

  agent goal "<big goal>" --by <date> [--dry-run]
      Break a big goal into subtasks with due dates leading up to the deadline.

  agent today
      Read your open tasks and pick the top 3 to focus on today, with reasons.

  agent reset [--yes] [--keep-labels]
      Delete all tasks (and labels) in the Inbox so you can rehearse cleanly.
`);
}

const [cmd, ...rest] = process.argv.slice(2);
const { flags, positional } = parseFlags(rest);

try {
  switch (cmd) {
    case "dump":
      await runDump(positional.join(" "), { dryRun: flags.dryRun });
      break;
    case "goal":
      await runGoal(positional.join(" "), flags.by, { dryRun: flags.dryRun });
      break;
    case "today":
      await runToday();
      break;
    case "reset":
      await runReset({ yes: flags.yes, keepLabels: flags.keepLabels });
      break;
    case undefined:
    case "help":
    case "--help":
    case "-h":
      usage();
      break;
    default:
      console.error(`Unknown command: ${cmd}\n`);
      usage();
      process.exit(1);
  }
} catch (err) {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
}
