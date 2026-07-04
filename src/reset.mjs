// RESET — wipe demo tasks (and labels) so rehearsals start from a clean slate.
// Destructive: asks for confirmation unless --yes is passed.

import { createInterface } from "node:readline/promises";
import {
  listProjects,
  listProjectTasks,
  deleteTask,
  listLabels,
  deleteLabel,
} from "./vikunja.mjs";
import { c } from "./util.mjs";

async function confirm(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ans = (await rl.question(question)).trim().toLowerCase();
  rl.close();
  return ans === "y" || ans === "yes";
}

export async function runReset({
  yes = false,
  projectId = 1,
  keepLabels = false,
  quiet = false,
} = {}) {
  const projects = await listProjects();
  const target = projects.find((p) => p.id === projectId) ?? projects[0];
  if (!target) {
    console.log("No projects found — nothing to reset.");
    return;
  }

  const tasks = await listProjectTasks(target.id);
  const labels = keepLabels ? [] : await listLabels();

  if (tasks.length === 0 && labels.length === 0) {
    if (!quiet) console.log("Already clean — nothing to reset.");
    return;
  }

  const labelNote = keepLabels ? "" : ` and ${labels.length} label(s)`;
  if (!yes) {
    console.log(
      c.yellow(
        `This will permanently delete ${tasks.length} task(s)${labelNote} in "${target.title}".`
      )
    );
    const ok = await confirm("Proceed? [y/N] ");
    if (!ok) {
      console.log("Cancelled — nothing deleted.");
      return;
    }
  }

  for (const t of tasks) await deleteTask(t.id);
  for (const l of labels) await deleteLabel(l.id);

  if (!quiet) {
    console.log(
      c.green(`✓ Reset — deleted ${tasks.length} task(s)${labelNote}.`)
    );
  }
}
