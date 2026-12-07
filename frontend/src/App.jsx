import { useEffect, useState } from "react";
import {
  AlertCircle,
  GraduationCap,
  CheckCircle2,
  AlertTriangle,
  LogIn,
  LogOut,
  Moon,
  Sun,
  User,
} from "lucide-react";
import {
  checkHealth,
  deleteCurriculum,
  fetchCurrentUser,
  generateCurriculum,
  getCurriculum,
  listCurricula,
} from "./api/curriculumApi";
import AuthModal from "./components/AuthModal";
import CurriculumForm from "./components/CurriculumForm";
import CurriculumView from "./components/CurriculumView";
import HistorySidebar from "./components/HistorySidebar";

const INITIAL_FORM = {
  course_title: "",
  target_audience: "",
  difficulty_level: "Intermediate",
  duration_weeks: 8,
  weekly_hours: 6,
  prerequisites: "",
  focus_areas: "",
  college_syllabus: "",
};

export default function App() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [curriculum, setCurriculum] = useState(null);
  const [history, setHistory] = useState([]);
  const [health, setHealth] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [loadingId, setLoadingId] = useState(null);
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const refreshHistory = async () => {
    try {
      const rows = await listCurricula();
      setHistory(rows || []);
    } catch {
      // Backend might be offline on initial render
    }
  };

  useEffect(() => {
    checkHealth()
      .then((info) => setHealth(info))
      .catch(() => setHealth({ status: "offline", groq_configured: false }));

    if (localStorage.getItem("curricuforge_token")) {
      fetchCurrentUser()
        .then((u) => setUser(u))
        .catch(() => localStorage.removeItem("curricuforge_token"));
    }
    refreshHistory();
  }, []);

  const handleAuthSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    refreshHistory();
  };

  const handleLogout = () => {
    localStorage.removeItem("curricuforge_token");
    setUser(null);
    setCurriculum(null);
    refreshHistory();
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError("");
    setGenerating(true);
    try {
      const created = await generateCurriculum({
        ...form,
        role: user?.role || "student",
      });
      setCurriculum(created);
      await refreshHistory();
    } catch (err) {
      setError(err.message || "Failed to generate curriculum.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectSaved = async (id) => {
    setError("");
    setLoadingId(id);
    try {
      const data = await getCurriculum(id);
      setCurriculum(data);
    } catch (err) {
      setError(err.message || "Failed to load saved curriculum.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteSaved = async (id) => {
    setError("");
    try {
      await deleteCurriculum(id);
      if (curriculum?.id === id) setCurriculum(null);
      await refreshHistory();
    } catch (err) {
      setError(err.message || "Failed to delete curriculum.");
    }
  };

  return (
    <div className={`min-h-screen transition-colors ${darkMode ? "bg-slate-900 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      {/* Top Navbar */}
      <header className={`no-print border-b ${darkMode ? "border-slate-800 bg-slate-950" : "border-slate-200 bg-white"}`}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">CurricuForge AI</h1>
              <p className="text-xs text-slate-400">
                Generative AI-Based Automated Curriculum Design System
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            {health?.status === "ok" ? (
              health.groq_configured ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Groq Connected ({health.model})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-amber-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Set GROQ_API_KEY
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-500/15 px-3 py-1 text-slate-400">
                Backend: {health ? "Offline" : "Checking..."}
              </span>
            )}

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title="Toggle Dark Mode"
              className={`rounded-xl border p-2 transition ${darkMode
                  ? "border-slate-700 bg-slate-800 text-amber-400 hover:bg-slate-700"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Auth Button / User Badge */}
            {user ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/15 px-3 py-1.5 text-indigo-500">
                  <User className="h-3.5 w-3.5" />
                  {user.name} ({user.role})
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-2.5 py-1.5 text-rose-500 hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-white transition hover:bg-indigo-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-500">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>{error}</div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <HistorySidebar
              items={history}
              selectedId={curriculum?.id}
              onSelect={handleSelectSaved}
              onDelete={handleDeleteSaved}
              loadingId={loadingId}
              darkMode={darkMode}
            />
          </div>

          <div className="space-y-6 lg:col-span-9">
            <div className="no-print">
              <CurriculumForm
                form={form}
                onChange={setForm}
                onSubmit={handleGenerate}
                loading={generating}
              />
            </div>

            {generating && (
              <div className={`rounded-2xl border p-10 text-center shadow-sm ${darkMode ? "border-slate-700 bg-slate-800" : "border-indigo-100 bg-white"}`}>
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                <p className="mt-4 text-sm font-semibold">
                  Designing structured curriculum with Groq AI...
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Generating learning outcomes, units, weekly schedule, assignments, mini-projects, and industry skills.
                </p>
              </div>
            )}

            {!generating && curriculum && (
              <CurriculumView curriculum={curriculum} darkMode={darkMode} />
            )}

            {!generating && !curriculum && (
              <div className={`rounded-2xl border border-dashed p-10 text-center ${darkMode ? "border-slate-700 bg-slate-800/50" : "border-slate-300 bg-white/70"}`}>
                <GraduationCap className="mx-auto h-10 w-10 text-slate-400" />
                <h3 className="mt-3 text-sm font-semibold">
                  Ready to design your course curriculum
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Fill out the course requirements above (or click a preset) and submit to generate and save a full syllabus.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {showAuth && (
        <AuthModal onClose={() => setShowAuth(false)} onSuccess={handleAuthSuccess} />
      )}
    </div>
  );
}