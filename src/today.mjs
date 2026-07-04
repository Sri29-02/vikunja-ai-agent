// Feature 3 — Daily plan.
// Read all open tasks, have Claude pick the top 3 to do today and explain
// its reasoning. Read-only: it does not modify anything in Vikunja.

import { askClaudeJson } from "./claude.mjs";
import {
  listOpenTasks,
  listTasksByLabel,
  listLabels,
  createLabel,
  addLabelToTask,
  removeLabelFromTask,
} from "./vikunja.mjs";
import { todayISO, PRIORITY_LABEL, TODAY_COLOR, c } from "./util.mjs";

const TODAY_LABEL = "today";

function buildPrompt(tasks) {
  // Hand Claude a compact, clean view of each open task.
  const rows = tasks.map((t) => ({
    id: t.identifier || `#${t.id}`,
    title: t.title,
    priority: t.priority,
    due_date:
      t.due_date && !t.due_date.startsWith("0001")
        ? t.due_date.slice(0, 10)
        : null,
    labels: (t.labels ?? []).map((l) => l.title),
    project: t.projectTitle,
  }));

  return `You are a focus coach. Today's date is ${todayISO()}.

Here are all of my open tasks as JSON:
${JSON.stringify(rows, null, 2)}

Pick the THREE I should focus on today. Weigh deadlines (overdue or due soon
first), priority, and momentum. Prefer a realistic, balanced day over three
giant tasks.

Reply with ONLY JSON in this shape, no prose, no markdown fences:
{
  "picks": [
    {"id": "#1", "title": "...", "why": "one concise sentence on why today"}
  ],
  "summary": "one short sentence framing the day"
}`;
}

export async function runToday() {
  console.log(c.dim("Reading your open tasks…"));
  const tasks = await listOpenTasks();

  if (tasks.length === 0) {
    console.log("No open tasks — inbox zero. 🎉");
    return;
  }

  console.log(c.dim(`Found ${tasks.length} open tasks. Asking Claude…\n`));
  const plan = await askClaudeJson(buildPrompt(tasks));
  const picks = Array.isArray(plan.picks) ? plan.picks : [];

  // Resolve each pick to its live task, then move the #today label onto them.
  const pickTasks = picks
    .map((p) => tasks.find((t) => (t.identifier || `#${t.id}`) === p.id))
    .filter(Boolean);
  await retagToday(pickTasks);

  console.log(c.bold(`Top ${picks.length} for today — ${todayISO()}\n`));
  picks.forEach((p, i) => {
    const match = tasks.find((t) => (t.identifier || `#${t.id}`) === p.id);
    const meta = match ? metaLine(match) : "";
    console.log(`  ${c.bold(`${i + 1}. ${p.title}`)}  ${c.dim(p.id)}`);
    if (meta) console.log(`     ${meta}`);
    console.log(`     ${c.green("→")} ${p.why}\n`);
  });

  if (plan.summary) console.log(c.dim(plan.summary));
  console.log(c.cyan(`\nTagged ${pickTasks.length} task(s) #today in Vikunja.`));
}

// Ensure the #today label exists, remove it from any task that isn't a current
// pick (yesterday's picks — done or not), and add it to today's picks. Net
// effect: exactly the current 3 tasks carry #today.
async function retagToday(pickTasks) {
  const labels = await listLabels();
  let today = labels.find((l) => l.title.toLowerCase() === TODAY_LABEL);
  if (!today) today = await createLabel(TODAY_LABEL, TODAY_COLOR);

  const pickIds = new Set(pickTasks.map((t) => t.id));

  // Query tasks that currently carry #today (includes done tasks), and strip
  // the label from any that isn't a current pick.
  const currentlyTagged = await listTasksByLabel(today.id);
  const taggedIds = new Set(currentlyTagged.map((t) => t.id));
  for (const t of currentlyTagged) {
    if (!pickIds.has(t.id)) await removeLabelFromTask(t.id, today.id);
  }
  // Tag current picks that aren't already tagged.
  for (const t of pickTasks) {
    if (!taggedIds.has(t.id)) await addLabelToTask(t.id, today.id);
  }
}

function metaLine(t) {
  const pr = t.priority || 0;
  const prColor = pr >= 4 ? c.red : pr === 3 ? c.yellow : c.dim;
  const due =
    t.due_date && !t.due_date.startsWith("0001")
      ? c.magenta(`due ${t.due_date.slice(0, 10)}`)
      : "";
  const labels = (t.labels ?? []).map((l) => c.cyan(`#${l.title}`)).join(" ");
  return `${prColor(`P${pr} ${PRIORITY_LABEL[pr] ?? ""}`)}  ${labels}  ${due}`
    .replace(/\s+/g, " ")
    .trim();
}
