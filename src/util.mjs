// Small shared helpers.

export const PRIORITY_LABEL = {
  0: "—",
  1: "Low",
  2: "Medium",
  3: "High",
  4: "Urgent",
  5: "DO NOW",
};

// A pleasant, visually-distinct palette.
const PALETTE = [
  "e6194b", "3cb44b", "4363d8", "f58231", "911eb4",
  "42d4f4", "f032e6", "469990", "9a6324", "800000",
  "808000", "000075", "e6beff", "aaffc3", "fabed4",
  "ffd8b1",
];

// Reserved color for the special "today" label so it stands out.
export const TODAY_COLOR = "ffe119"; // bright yellow

// Pick the first palette color not already in use, so freshly-created labels
// don't collide. Falls back to cycling the palette once it's exhausted.
export function nextColor(usedColors) {
  for (const col of PALETTE) if (!usedColors.has(col)) return col;
  return PALETTE[usedColors.size % PALETTE.length];
}

// Turn a plain "YYYY-MM-DD" date into an RFC3339 timestamp at 17:00 UTC,
// which is what Vikunja's due_date field expects. Returns null for empty input.
export function toDueDate(dateStr) {
  if (!dateStr) return null;
  const d = String(dateStr).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  return `${d}T17:00:00Z`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// ANSI color helpers for nicer terminal output.
const useColor = process.stdout.isTTY;
const wrap = (code) => (s) => (useColor ? `[${code}m${s}[0m` : `${s}`);
export const c = {
  bold: wrap("1"),
  dim: wrap("2"),
  green: wrap("32"),
  yellow: wrap("33"),
  blue: wrap("34"),
  magenta: wrap("35"),
  cyan: wrap("36"),
  red: wrap("31"),
};
