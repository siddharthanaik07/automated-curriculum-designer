const API_BASE = import.meta.env.VITE_API_BASE || "/api";

function getAuthHeaders(extra = {}) {
  const token = localStorage.getItem("curricuforge_token");
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra };
}

async function parseResponse(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }
  if (!response.ok) {
    throw new Error(data?.detail || `Request failed with status ${response.status}`);
  }
  return data;
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return parseResponse(res);
}

// --- Auth ---
export async function registerUser({ name, email, password, role }) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password, role }),
  });
  return parseResponse(res);
}

export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseResponse(res);
}

export async function fetchCurrentUser() {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

// --- Curricula ---
export async function generateCurriculum(payload) {
  const res = await fetch(`${API_BASE}/generate`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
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
    headers: getAuthHeaders(),
    body: formData,
  });
  return parseResponse(res);
}

export async function listCurricula() {
  const res = await fetch(`${API_BASE}/curricula`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function getCurriculum(id) {
  const res = await fetch(`${API_BASE}/curricula/${id}`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function deleteCurriculum(id) {
  const res = await fetch(`${API_BASE}/curricula/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

// --- Semantic Search (ChromaDB) ---
export async function searchCurriculaSemantic(query) {
  const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

// --- Weekly Quiz ---
export async function generateWeeklyQuiz(payload) {
  const res = await fetch(`${API_BASE}/generate-quiz`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

// --- Inline Edit ---
export async function updateCurriculum(id, payload) {
  const res = await fetch(`${API_BASE}/curricula/${id}`, {
    method: "PUT",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

// --- AI Co-Pilot Refine ---
export async function refineCurriculum(id, instruction) {
  const res = await fetch(`${API_BASE}/curricula/${id}/refine`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ instruction }),
  });
  return parseResponse(res);
}

// --- Syllabus Gap / Industry Readiness Analyzer ---
export async function analyzeSyllabusGap(payload) {
  const res = await fetch(`${API_BASE}/analyze-gap`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

// --- Classrooms ---
export async function listClassrooms() {
  const res = await fetch(`${API_BASE}/classrooms`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function createClassroom(payload) {
  const res = await fetch(`${API_BASE}/classrooms`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function joinClassroom(joinCode) {
  const res = await fetch(`${API_BASE}/classrooms/join`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ join_code: joinCode }),
  });
  return parseResponse(res);
}

export async function postCurriculumToClassroom(classroomId, curriculumId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/post`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ curriculum_id: curriculumId }),
  });
  return parseResponse(res);
}

export async function listClassroomCurricula(classroomId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/curricula`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

// --- Student Progress & Faculty Analytics ---
export async function updateWeekProgress(payload) {
  const res = await fetch(`${API_BASE}/progress`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function getStudentProgress(curriculumId) {
  const res = await fetch(`${API_BASE}/progress/${curriculumId}`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function getClassroomAnalytics(classroomId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/analytics`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

// --- Roster & Announcements ---
export async function getClassroomRoster(classroomId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/roster`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function removeStudentFromClassroom(classroomId, studentId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/students/${studentId}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function unpostCurriculumFromClassroom(classroomId, curriculumId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/curricula/${curriculumId}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function createAnnouncement(classroomId, payload) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/announcements`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function listAnnouncements(classroomId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/announcements`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

// --- AI Tutor & Study Tools ---
export async function askAiTutor(payload) {
  const res = await fetch(`${API_BASE}/tutor/ask`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function generateFlashcards(payload) {
  const res = await fetch(`${API_BASE}/study-tools/flashcards`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function generateRevisionSheet(payload) {
  const res = await fetch(`${API_BASE}/study-tools/revision-sheet`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

// --- Assignments & Submissions ---
export async function generateUnitAssignment(payload) {
  const res = await fetch(`${API_BASE}/assignments/generate`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function listClassroomAssignments(classroomId) {
  const res = await fetch(`${API_BASE}/classrooms/${classroomId}/assignments`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}

export async function submitAssignment(assignmentId, payload) {
  const res = await fetch(`${API_BASE}/assignments/${assignmentId}/submit`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function listAssignmentSubmissions(assignmentId) {
  const res = await fetch(`${API_BASE}/assignments/${assignmentId}/submissions`, {
    headers: getAuthHeaders(),
  });
  return parseResponse(res);
}