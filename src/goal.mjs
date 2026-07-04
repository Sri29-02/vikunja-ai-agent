// Feature 2 — Goal breakdown.
// Take one big goal + a deadline, have Claude decompose it into ordered
// subtasks with due dates that ramp up to the deadline, then create a parent
// task in Vikunja with those subtasks linked underneath.

import { askClaudeJson } from "./claude.mjs";
import {
  listLabels,
  createLabel,
  createTask,
  addLabelToTask,
  addSubtask,
} from "./vikunja.mjs";
import { nextColor, toDueDate, todayISO, PRIORITY_LABEL, c } from "./util.mjs";

function buildPrompt(goal, by, existingLabels) {
  const labelList = existingLabels.length
    ? existingLabels.map((l) => l.title).join(", ")
    : "(none yet)";
  return `You are a project-planning assistant. Today's date is ${todayISO()}.

The user has ONE big goal and a target deadline. Break it into a sequence of
concrete, ordered subtasks that realistically lead up to the deadline.

Goal: "${goal}"
Deadline (may be fuzzy, e.g. "sunday", "in 3 weeks"): "${by}"

Instructions:
- First resolve the deadline to a concrete "YYYY-MM-DD" date relative to today.
- Produce 4-8 subtasks in the order they should be done.
- Spread their due dates sensibly between today and the deadline (earlier steps
  earlier), with the final step on or just before the deadline. Never schedule
  a due date in the past.
- Give each subtask a "priority" 1-5 (1=Low..5=DO NOW); later/critical steps
  closer to the deadline should trend higher.
- Suggest 1-2 short lowercase "labels" per subtask, reusing where sensible from
  these existing labels: ${labelList}.

Reply with ONLY JSON in this exact shape, no prose, no markdown fences:
{
  "deadline": "YYYY-MM-DD",
  "labels": ["..."],            // labels to tag the parent goal task with
  "subtasks": [
    {"title": "...", "due_date": "YYYY-MM-DD", "priority": 3, "labels": ["..."]}
  ]
}`;
}

export async function runGoal(goal, by, { dryRun = false, projectId = 1 } = {}) {
  if (!goal || !goal.trim()) {
    throw new Error('Missing goal. Usage: agent goal "<big goal>" --by <date>');
  }
  if (!by) {
    throw new Error('Missing deadline. Add --by <date>, e.g. --by sunday');
  }

  console.log(c.dim("Planning with Claude…"));
  const existing = await listLabels();
  const plan = await askClaudeJson(buildPrompt(goal, by, existing));

  const subtasks = Array.isArray(plan.subtasks) ? plan.subtasks : [];
  if (subtasks.length === 0) {
    console.log("Claude didn't produce any subtasks for that goal.");
    return;
  }

  console.log(`\n${c.bold(goal)}`);
  console.log(c.dim(`Deadline: ${plan.deadline ?? by}\n`));
  subtasks.forEach((s, i) => printStep(i + 1, s));

  if (dryRun) {
    console.log(c.yellow("\n(dry run — nothing was created in Vikunja)"));
    return;
  }

  // Ensure all needed labels exist.
  const labelMap = new Map(existing.map((l) => [l.title.toLowerCase(), l.id]));
  const used = new Set(existing.map((l) => l.hex_color).filter(Boolean));
  const wanted = new Set(
    [...(plan.labels ?? []), ...subtasks.flatMap((s) => s.labels ?? [])].map(
      (l) => l.toLowerCase()
    )
  );
  for (const name of wanted) {
    if (!labelMap.has(name)) {
      const color = nextColor(used);
      used.add(color);
      const created = await createLabel(name, color);
      labelMap.set(name, created.id);
    }
  }

  const attachLabels = async (taskId, names) => {
    for (const name of names ?? []) {
      const id = labelMap.get(name.toLowerCase());
      if (id) await addLabelToTask(taskId, id);
    }
  };

  console.log(c.dim("\nCreating goal + subtasks in Vikunja…"));

  // Parent goal task, due on the deadline.
  const parent = await createTask(projectId, {
    title: goal,
    description: `Goal with a target of ${plan.deadline ?? by}.`,
    priority: 4,
    due_date: toDueDate(plan.deadline),
  });
  await attachLabels(parent.id, plan.labels);
  console.log(`  ${c.green("✓")} ${parent.identifier} ${c.bold(goal)} (goal)`);

  // Subtasks, linked under the parent.
  for (const s of subtasks) {
    const child = await createTask(projectId, {
      title: s.title,
      priority: clampPriority(s.priority),
      due_date: toDueDate(s.due_date),
    });
    await addSubtask(parent.id, child.id);
    await attachLabels(child.id, s.labels);
    console.log(
      `    ${c.green("└")} ${child.identifier} ${s.title} ${c.magenta(
        s.due_date ?? ""
      )}`
    );
  }
  console.log(
    c.bold(`\nDone — goal + ${subtasks.length} subtask(s) added to Vikunja.`)
  );
}

function clampPriority(p) {
  const n = Number(p);
  if (!Number.isFinite(n)) return 2;
  return Math.min(5, Math.max(1, Math.round(n)));
}

function printStep(n, s) {
  const pr = clampPriority(s.priority);
  const prColor = pr >= 4 ? c.red : pr === 3 ? c.yellow : c.dim;
  const labels = (s.labels ?? []).map((l) => c.cyan(`#${l}`)).join(" ");
  console.log(
    `  ${c.dim(`${n}.`)} ${c.bold(s.title)}  ${c.magenta(
      s.due_date ?? ""
    )}  ${prColor(`P${pr} ${PRIORITY_LABEL[pr]}`)}  ${labels}`.replace(
      /\s+$/,
      ""
    )
  );
}
