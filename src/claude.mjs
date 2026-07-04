// Wrapper around the Claude Code CLI in headless ("print") mode.
// This reuses the user's existing Claude Code login — no separate
// Anthropic API key required.
//
// We invoke:  claude -p --output-format json
// feeding the prompt on stdin. Claude Code returns a JSON envelope; the
// model's actual answer is in the `.result` field.

import { execFile } from "node:child_process";

export function askClaudeText(prompt) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "claude",
      ["-p", "--output-format", "json"],
      { maxBuffer: 64 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err && !stdout) {
          return reject(new Error(`claude CLI failed: ${err.message}\n${stderr}`));
        }
        let envelope;
        try {
          envelope = JSON.parse(stdout);
        } catch {
          return reject(
            new Error(`Could not parse claude output:\n${stdout.slice(0, 500)}`)
          );
        }
        if (envelope.is_error) {
          return reject(new Error(`claude returned an error: ${envelope.result}`));
        }
        resolve(envelope.result ?? "");
      }
    );
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

// Ask Claude and parse a JSON value out of its reply. The prompt should
// instruct the model to reply with JSON only, but we defensively strip
// markdown fences and grab the outermost JSON structure just in case.
export async function askClaudeJson(prompt) {
  const text = await askClaudeText(prompt);
  return parseJson(text);
}

function parseJson(text) {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    /* fall through to extraction */
  }

  // Strip a ```json ... ``` (or plain ```) fence if present.
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      /* fall through */
    }
  }

  // Grab from the first bracket to its matching last bracket.
  const start = trimmed.search(/[[{]/);
  const end = Math.max(trimmed.lastIndexOf("]"), trimmed.lastIndexOf("}"));
  if (start !== -1 && end > start) {
    return JSON.parse(trimmed.slice(start, end + 1));
  }

  throw new Error(`Claude did not return JSON. Raw reply:\n${text.slice(0, 500)}`);
}
