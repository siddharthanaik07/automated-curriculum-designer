const API_BASE = import.meta.env.VITE_API_BASE || "/api";

async function parseResponse(response) {
  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }
  if (!response.ok) {
    const message = data?.detail || `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data;
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return parseResponse(res);
}

export async function generateCurriculum(payload) {
  const res = await fetch(`${API_BASE}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      college_syllabus: payload.college_syllabus?.trim() || null,
    }),
  });
  return parseResponse(res);
}

export async function extractSyllabus(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/extract-syllabus`, {
    method: "POST",
    body: formData,
  });
  return parseResponse(res);
}

export async function listCurricula() {
  const res = await fetch(`${API_BASE}/curricula`);
  return parseResponse(res);
}

export async function getCurriculum(id) {
  const res = await fetch(`${API_BASE}/curricula/${id}`);
  return parseResponse(res);
}

export async function deleteCurriculum(id) {
  const res = await fetch(`${API_BASE}/curricula/${id}`, {
    method: "DELETE",
  });
  return parseResponse(res);
}
