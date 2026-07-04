// Minimal Vikunja API client. Reads config from the environment
// (loaded from .env by the CLI entrypoint).

const API_URL = process.env.VIKUNJA_API_URL ?? "http://localhost:3456/api/v1";
const TOKEN = process.env.VIKUNJA_TOKEN;

// Vikunja priority scale, for reference by callers.
export const PRIORITY = {
  1: "Low",
  2: "Medium",
  3: "High",
  4: "Urgent",
  5: "DO NOW",
};

async function api(path, { method = "GET", body } = {}) {
  if (!TOKEN) throw new Error("VIKUNJA_TOKEN is empty — set it in .env");
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Vikunja ${method} ${path} → ${res.status}: ${text}`);
  }
  // DELETE and some endpoints may return empty bodies.
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const listProjects = () => api("/projects");

export const listLabels = () => api("/labels");

export const createLabel = (title, hex_color) =>
  api("/labels", { method: "PUT", body: { title, hex_color } });

// Create a task in a project. `fields` may include title, description,
// priority (1-5), due_date (RFC3339 string).
export const createTask = (projectId, fields) =>
  api(`/projects/${projectId}/tasks`, { method: "PUT", body: fields });

export const addLabelToTask = (taskId, labelId) =>
  api(`/tasks/${taskId}/labels`, { method: "PUT", body: { label_id: labelId } });

export const removeLabelFromTask = (taskId, labelId) =>
  api(`/tasks/${taskId}/labels/${labelId}`, { method: "DELETE" });

export const updateTask = (taskId, fields) =>
  api(`/tasks/${taskId}`, { method: "POST", body: fields });

// Link a child task under a parent as a subtask.
export const addSubtask = (parentId, childId) =>
  api(`/tasks/${parentId}/relations`, {
    method: "PUT",
    body: {
      task_id: parentId,
      other_task_id: childId,
      relation_kind: "subtask",
    },
  });

export const deleteTask = (taskId) =>
  api(`/tasks/${taskId}`, { method: "DELETE" });

export const deleteLabel = (labelId) =>
  api(`/labels/${labelId}`, { method: "DELETE" });

// Every task in a project (done and not), following pagination.
export async function listProjectTasks(projectId) {
  const all = [];
  for (let page = 1; ; page++) {
    const batch =
      (await api(`/projects/${projectId}/tasks?per_page=50&page=${page}`)) ?? [];
    all.push(...batch);
    if (batch.length < 50) break;
  }
  return all;
}

// Every task (done and not) across every project the token can see.
export async function listAllTasks() {
  const projects = await listProjects();
  const byProject = await Promise.all(
    projects.map(async (p) =>
      (await listProjectTasks(p.id)).map((t) => ({ ...t, projectTitle: p.title }))
    )
  );
  return byProject.flat();
}

// All non-done tasks across every project.
export async function listOpenTasks() {
  return (await listAllTasks()).filter((t) => !t.done);
}

// Every task currently carrying a given label (done tasks included), so label
// cleanup is airtight regardless of task state.
export async function listTasksByLabel(labelId) {
  return (await listAllTasks()).filter((t) =>
    (t.labels ?? []).some((l) => l.id === labelId)
  );
}
