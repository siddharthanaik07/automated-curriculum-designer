import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  User,
  Users,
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
import ClassroomsView from "./components/ClassroomsView";
import CurriculumForm from "./components/CurriculumForm";
import CurriculumView from "./components/CurriculumView";
import DashboardView from "./components/DashboardView";
import GapAnalyzerView from "./components/GapAnalyzerView";
import LibraryView from "./components/LibraryView";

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
  const [activeView, setActiveView] = useState("dashboard"); // dashboard | studio | classrooms | library | gap | workspace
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

  const isStudent = user?.role === "student";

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
        .then((u) => {
          setUser(u);
          if (u?.role === "student" && activeView === "studio") {
            setActiveView("classrooms");
          }
        })
        .catch(() => localStorage.removeItem("curricuforge_token"));
    }
    refreshHistory();
  }, []);

  const handleAuthSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    if (loggedInUser?.role === "student" && activeView === "studio") {
      setActiveView("classrooms");
    }
    refreshHistory();
  };

  const handleLogout = () => {
    localStorage.removeItem("curricuforge_token");
    setUser(null);
    setCurriculum(null);
    setActiveView("dashboard");
    refreshHistory();
  };

  const handleNavigate = (view) => {
    if (isStudent && view === "studio") {
      setActiveView("classrooms");
      return;
    }
    setActiveView(view);
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (isStudent) return;
    setError("");
    setGenerating(true);
    try {
      const created = await generateCurriculum({
        ...form,
        role: user?.role || "faculty",
      });
      setCurriculum(created);
      await refreshHistory();
      setActiveView("workspace");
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
      setActiveView("workspace");
    } catch (err) {
      setError(err.message || "Failed to load saved curriculum.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteSaved = async (id) => {
    if (isStudent) return;
    setError("");
    try {
      await deleteCurriculum(id);
      if (curriculum?.id === id) {
        setCurriculum(null);
        if (activeView === "workspace") setActiveView("library");
      }
      await refreshHistory();
    } catch (err) {
      setError(err.message || "Failed to delete curriculum.");
    }
  };

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(!isStudent ? [{ id: "studio", label: "Curriculum Studio", icon: PlusCircle }] : []),
    { id: "classrooms", label: "Classrooms", icon: Users },
    { id: "library", label: "Library", icon: BookOpen, badge: history.length },
    { id: "gap", label: "Gap Analyzer", icon: ShieldCheck },
    ...(curriculum ? [{ id: "workspace", label: "Active Workspace", icon: FileText }] : []),
  ];

  return (
    <div
      className={`flex min-h-screen transition-colors ${darkMode ? "bg-slate-900 text-slate-100" : "bg-slate-50 text-slate-900"
        }`}
    >
      {/* Left SaaS Navigation Sidebar */}
      <aside
        className={`no-print hidden w-64 shrink-0 flex-col border-r md:flex ${darkMode ? "border-slate-800 bg-slate-950" : "border-slate-200 bg-white"
          }`}
      >
        <div className="flex items-center gap-3 border-b border-slate-500/15 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight">CurricuForge AI</h1>
            <p className="text-[11px] text-slate-400">EdTech Studio v2.0</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${active
                    ? "bg-indigo-600 text-white shadow-xs"
                    : darkMode
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-indigo-500/15 text-indigo-500"
                      }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-500/15 p-4 text-[11px] text-slate-400">
          Powered by Groq LPU + ChromaDB
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header
          className={`no-print flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6 ${darkMode ? "border-slate-800 bg-slate-950/80" : "border-slate-200 bg-white/90"
            }`}
        >
          {/* Mobile Nav Pills */}
          <div className="flex flex-wrap items-center gap-1.5 md:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${activeView === item.id ? "bg-indigo-600 text-white" : "bg-slate-500/15"
                  }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <h2 className="hidden text-sm font-bold capitalize md:block">
            {navItems.find((n) => n.id === activeView)?.label}
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            {health?.status === "ok" ? (
              health.groq_configured ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Groq Connected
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
        </header>

        {/* Active View Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-500">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>{error}</div>
            </div>
          )}

          {activeView === "dashboard" && (
            <DashboardView
              items={history}
              onNavigate={handleNavigate}
              onSelectCourse={handleSelectSaved}
              darkMode={darkMode}
            />
          )}

          {activeView === "studio" && !isStudent && (
            <div className="space-y-6">
              <CurriculumForm
                form={form}
                onChange={setForm}
                onSubmit={handleGenerate}
                loading={generating}
              />
              {generating && (
                <div
                  className={`rounded-2xl border p-10 text-center shadow-sm ${darkMode ? "border-slate-700 bg-slate-800" : "border-indigo-100 bg-white"
                    }`}
                >
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                  <p className="mt-4 text-sm font-semibold">
                    Designing structured curriculum with Groq AI...
                  </p>
                </div>
              )}
            </div>
          )}

          {activeView === "classrooms" && (
            <ClassroomsView
              user={user}
              facultyCurricula={history}
              onOpenCourse={handleSelectSaved}
              onJoinedRoom={refreshHistory}
              darkMode={darkMode}
            />
          )}

          {activeView === "library" && (
            <LibraryView
              items={history}
              onSelect={handleSelectSaved}
              onDelete={isStudent ? undefined : handleDeleteSaved}
              loadingId={loadingId}
              darkMode={darkMode}
            />
          )}

          {activeView === "gap" && <GapAnalyzerView darkMode={darkMode} />}

          {activeView === "workspace" && curriculum && (
            <CurriculumView
              curriculum={curriculum}
              darkMode={darkMode}
              isStudent={isStudent}
              onUpdated={(updated) => {
                setCurriculum(updated);
                refreshHistory();
              }}
            />
          )}
        </main>
      </div>

      {showAuth && (
        <AuthModal onClose={() => setShowAuth(false)} onSuccess={handleAuthSuccess} />
      )}
    </div>
  );
}