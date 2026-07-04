// Feature 1 — Brain-dump.
// Take messy free-form text, have Claude extract discrete, prioritized,
// labeled tasks, then create them in Vikunja.

import { askClaudeJson } from "./claude.mjs";
import {
  listLabels,
  createLabel,
  createTask,
  addLabelToTask,
} from "./vikunja.mjs";
import { nextColor, toDueDate, todayISO, PRIORITY_LABEL, c } from "./util.mjs";

function buildPrompt(text, existingLabels) {
  const labelList = existingLabels.length
    ? existingLabels.map((l) => l.title).join(", ")
    : "(none yet)";
  return `You are a task-extraction assistant. Today's date is ${todayISO()}.

Read the following brain-dump and extract the discrete, actionable tasks it
contains. Merge duplicates, split compound items, and ignore pure venting or
non-actionable chatter.

For EACH task, decide:
- "title": a short, action-oriented task title (start with a verb).
- "priority": integer 1-5 where 1=Low, 2=Medium, 3=High, 4=Urgent, 5=DO NOW.
  Judge urgency/importance from the text; default to 2 if unclear.
- "labels": 1-3 short lowercase labels grouping the task (e.g. "work",
  "errand", "health"). REUSE these existing labels wherever they fit: ${labelList}.
- "due_date": a "YYYY-MM-DD" date if the text implies timing (e.g. "by Friday",
  "tomorrow"), otherwise null. Resolve relative dates against today's date.
- "note": a one-line clarifying note, or "" if none.

Reply with ONLY a JSON array, no prose, no markdown fences. Shape:
[{"title": "...", "priority": 3, "labels": ["work"], "due_date": "2026-07-10", "note": "..."}]

Brain-dump:
"""
${text}
"""`;
}

export async function runDump(text, { dryRun = false, projectId = 1 } = {}) {
  if (!text || !text.trim()) {
    throw new Error('Nothing to dump. Usage: agent dump "your messy notes..."');
  }

  console.log(c.dim("Thinking with Claude…"));
  const existing = await listLabels();
  const tasks = await askClaudeJson(buildPrompt(text, existing));

  if (!Array.isArray(tasks) || tasks.length === 0) {
    console.log("No actionable tasks found in that text.");
    return;
  }

  console.log(
    `\n${c.bold(`Extracted ${tasks.length} task${tasks.length > 1 ? "s" : ""}:`)}\n`
  );
  for (const t of tasks) {
    printTask(t);
  }

  if (dryRun) {
    console.log(c.yellow("\n(dry run — nothing was created in Vikunja)"));
    return;
  }

  // Build a label name -> id map, creating any that don't exist yet.
  const labelMap = new Map(existing.map((l) => [l.title.toLowerCase(), l.id]));
  const used = new Set(existing.map((l) => l.hex_color).filter(Boolean));
  const wanted = new Set(
    tasks.flatMap((t) => (t.labels ?? []).map((l) => l.toLowerCase()))
  );
  for (const name of wanted) {
    if (!labelMap.has(name)) {
      const color = nextColor(used);
      used.add(color);
      const created = await createLabel(name, color);
      labelMap.set(name, created.id);
    }
  }

  console.log(c.dim("\nCreating tasks in Vikunja…"));
  for (const t of tasks) {
    const created = await createTask(projectId, {
      title: t.title,
      description: t.note ?? "",
      priority: clampPriority(t.priority),
      due_date: toDueDate(t.due_date),
    });
    for (const name of t.labels ?? []) {
      const id = labelMap.get(name.toLowerCase());
      if (id) await addLabelToTask(created.id, id);
    }
    console.log(`  ${c.green("✓")} ${created.identifier} ${t.title}`);
  }
  console.log(c.bold(`\nDone — ${tasks.length} task(s) added to Vikunja.`));
}

function clampPriority(p) {
  const n = Number(p);
  if (!Number.isFinite(n)) return 2;
  return Math.min(5, Math.max(1, Math.round(n)));
}

function printTask(t) {
  const pr = clampPriority(t.priority);
  const prColor = pr >= 4 ? c.red : pr === 3 ? c.yellow : c.dim;
  const labels = (t.labels ?? []).map((l) => c.cyan(`#${l}`)).join(" ");
  const due = t.due_date ? c.magenta(`due ${t.due_date}`) : "";
  console.log(`  ${c.bold(t.title)}`);
  console.log(
    `    ${prColor(`P${pr} ${PRIORITY_LABEL[pr]}`)}  ${labels}  ${due}`.replace(
      /\s+$/,
      ""
    )
  );
  if (t.note) console.log(`    ${c.dim(t.note)}`);
}
