import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FileJson,
  HelpCircle,
  Loader2,
  Save,
  Send,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  generateWeeklyQuiz,
  refineCurriculum,
  updateCurriculum,
} from "../api/curriculumApi";

const PIE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#06b6d4", "#8b5cf6"];

const QUICK_PROMPTS = [
  "Make Week 3 and Week 4 more hands-on with coding labs",
  "Add real-world industry case studies to every unit",
  "Include a capstone project with grading rubric",
  "Make the weekly schedule lighter for beginners",
];

export default function CurriculumView({
  curriculum,
  darkMode,
  onUpdated,
  isStudent = false,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(curriculum);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  // AI Co-Pilot Drawer State
  const [showCoPilot, setShowCoPilot] = useState(false);
  const [coPilotInput, setCoPilotInput] = useState("");
  const [coPilotLoading, setCoPilotLoading] = useState(false);

  // Interactive Quiz State (keyed by week number)
  const [quizLoadingWeek, setQuizLoadingWeek] = useState(null);
  const [quizzes, setQuizzes] = useState({});
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [submittedQuizzes, setSubmittedQuizzes] = useState({});

  useEffect(() => {
    setDraft(curriculum);
    setIsEditing(false);
    setActionError("");
    setQuizzes({});
    setSelectedAnswers({});
    setSubmittedQuizzes({});
  }, [curriculum?.id]);

  const data = isEditing ? draft : curriculum;

  // Analytics: Estimated hours per unit
  const unitHoursData = useMemo(() => {
    return (data?.units || []).map((u, idx) => ({
      name: `Unit ${u.unit_number || idx + 1}`,
      hours: Number(u.estimated_hours) || 4,
    }));
  }, [data]);

  // Analytics: Bloom's Taxonomy distribution
  const bloomsData = useMemo(() => {
    const counts = {};
    (data?.units || []).forEach((u) => {
      const level = u.blooms_level || "Apply";
      counts[level] = (counts[level] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [data]);

  if (!data) return null;

  const handleSaveEdit = async () => {
    setSaving(true);
    setActionError("");
    try {
      const { id, created_at, ...payload } = draft;
      const updated = await updateCurriculum(curriculum.id, payload);
      setIsEditing(false);
      onUpdated?.(updated);
    } catch (err) {
      setActionError(err.message || "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleRefine = async (instructionText) => {
    const text = (instructionText || coPilotInput).trim();
    if (!text) return;
    setCoPilotLoading(true);
    setActionError("");
    try {
      const updated = await refineCurriculum(curriculum.id, text);
      setCoPilotInput("");
      setShowCoPilot(false);
      onUpdated?.(updated);
    } catch (err) {
      setActionError(err.message || "AI Co-Pilot refinement failed.");
    } finally {
      setCoPilotLoading(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(curriculum, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(curriculum.overview?.title || "curriculum").replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleGenerateQuiz = async (weekItem) => {
    const wk = weekItem.week;
    setQuizLoadingWeek(wk);
    setActionError("");
    try {
      const res = await generateWeeklyQuiz({
        course_title: curriculum.overview?.title || "Course",
        week_number: wk,
        week_topic: weekItem.topic || `Week ${wk}`,
        key_concepts: weekItem.activities || [],
        difficulty_level: curriculum.overview?.difficulty_level || "Intermediate",
      });
      setQuizzes((prev) => ({ ...prev, [wk]: res.questions || [] }));
      setSelectedAnswers((prev) => ({ ...prev, [wk]: {} }));
      setSubmittedQuizzes((prev) => ({ ...prev, [wk]: false }));
    } catch (err) {
      setActionError(err.message || "Failed to generate quiz.");
    } finally {
      setQuizLoadingWeek(null);
    }
  };

  const handleSelectOption = (wk, qIdx, optionText) => {
    if (submittedQuizzes[wk]) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [wk]: { ...(prev[wk] || {}), [qIdx]: optionText },
    }));
  };

  const handleSubmitQuiz = (wk) => {
    setSubmittedQuizzes((prev) => ({ ...prev, [wk]: true }));
  };

  const cardClass = darkMode
    ? "rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-sm"
    : "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

  const subCardClass = darkMode
    ? "rounded-xl border border-slate-700 bg-slate-900/60 p-4"
    : "rounded-xl border border-slate-200 bg-slate-50 p-4";

  const inputClass = `w-full rounded-xl border px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none ${darkMode
      ? "border-slate-600 bg-slate-900 text-white"
      : "border-slate-300 bg-white text-slate-900"
    }`;

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-500">
          {actionError}
        </div>
      )}

      {/* Course Header Banner */}
      <div className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            {isEditing ? (
              <input
                type="text"
                value={draft.overview?.title || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    overview: { ...draft.overview, title: e.target.value },
                  })
                }
                className={`${inputClass} text-lg font-bold`}
              />
            ) : (
              <h2 className="text-2xl font-bold">{data.overview?.title}</h2>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-indigo-500/15 px-3 py-1 font-semibold text-indigo-500">
                {data.overview?.difficulty_level}
              </span>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-500">
                {data.overview?.duration_weeks} Weeks
              </span>
              <span className="rounded-full bg-slate-500/15 px-3 py-1 font-medium text-slate-400">
                {data.overview?.target_audience}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(curriculum);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-500/30 px-3 py-2 text-xs font-semibold hover:bg-slate-500/10"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              </>
            ) : (
              <>
                {!isStudent && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowCoPilot(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-700"
                    >
                      <Bot className="h-4 w-4" />
                      AI Co-Pilot
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${darkMode
                          ? "border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                      <Edit3 className="h-4 w-4" />
                      Edit
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${darkMode
                      ? "border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                >
                  <FileJson className="h-4 w-4" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Download className="h-4 w-4" />
                  PDF
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4">
          {isEditing ? (
            <textarea
              rows={3}
              value={draft.overview?.summary || ""}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  overview: { ...draft.overview, summary: e.target.value },
                })
              }
              className={inputClass}
            />
          ) : (
            <p className="text-sm leading-relaxed text-slate-400">
              {data.overview?.summary}
            </p>
          )}
        </div>

        {/* Section Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-500/20 pt-4">
          {[
            { id: "overview", label: "Overview & Analytics", icon: Sparkles },
            { id: "units", label: `Units (${data.units?.length || 0})`, icon: BookOpen },
            {
              id: "schedule",
              label: `Weekly Schedule & Quizzes (${data.weekly_schedule?.length || 0})`,
              icon: Calendar,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${activeTab === tab.id
                    ? "bg-indigo-600 text-white"
                    : darkMode
                      ? "bg-slate-700/60 text-slate-300 hover:bg-slate-700"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Overview & Analytics */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className={cardClass}>
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-400">
              Estimated Hours per Unit
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unitHoursData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="hours" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={cardClass}>
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-400">
              Bloom&apos;s Taxonomy Distribution
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={bloomsData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {bloomsData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Learning Outcomes */}
          {data.learning_outcomes?.length > 0 && (
            <div className={`${cardClass} lg:col-span-2`}>
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
                <Award className="h-5 w-5 text-indigo-500" />
                Course Learning Outcomes
              </h3>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {data.learning_outcomes.map((item, i) => {
                  const isObj = typeof item === "object" && item !== null;
                  const text = isObj ? item.outcome : item;
                  const code = isObj ? item.code : null;
                  const blooms = isObj ? item.blooms_level : null;
                  return (
                    <li key={i} className={`${subCardClass} flex items-start gap-2 text-sm`}>
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <div className="space-y-1">
                        <div>
                          {code && (
                            <span className="mr-1.5 font-bold text-indigo-500">{code}:</span>
                          )}
                          <span>{text}</span>
                        </div>
                        {blooms && (
                          <span className="inline-block rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-500">
                            {blooms}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Units */}
      {activeTab === "units" && (
        <div className="space-y-4">
          {(data.units || []).map((unit, idx) => (
            <div key={idx} className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">
                  Unit {unit.unit_number || idx + 1}: {unit.title}
                </h3>
                <div className="flex items-center gap-2 text-xs">
                  {unit.blooms_level && (
                    <span className="rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold text-violet-500">
                      {unit.blooms_level}
                    </span>
                  )}
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-1 font-semibold text-indigo-500">
                    {unit.estimated_hours || 4} hrs
                  </span>
                </div>
              </div>

              {isEditing ? (
                <textarea
                  rows={2}
                  value={unit.description || ""}
                  onChange={(e) => {
                    const updatedUnits = [...draft.units];
                    updatedUnits[idx] = { ...updatedUnits[idx], description: e.target.value };
                    setDraft({ ...draft, units: updatedUnits });
                  }}
                  className={`${inputClass} mt-3`}
                />
              ) : (
                <p className="mt-2 text-sm text-slate-400">{unit.description}</p>
              )}

              {unit.topics?.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {unit.topics.map((topic, tIdx) => (
                    <span
                      key={tIdx}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${darkMode ? "bg-slate-700 text-slate-200" : "bg-slate-100 text-slate-700"
                        }`}
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Weekly Schedule & Interactive Quizzes */}
      {activeTab === "schedule" && (
        <div className="space-y-4">
          {(data.weekly_schedule || []).map((weekItem) => {
            const wk = weekItem.week;
            const quizQuestions = quizzes[wk];
            const userAns = selectedAnswers[wk] || {};
            const isSubmitted = submittedQuizzes[wk];
            const score = isSubmitted
              ? (quizQuestions || []).filter((q, i) => userAns[i] === q.correct_answer).length
              : 0;

            return (
              <div key={wk} className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                      Week {wk}
                    </span>
                    <h3 className="text-lg font-bold">{weekItem.topic}</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleGenerateQuiz(weekItem)}
                    disabled={quizLoadingWeek === wk}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {quizLoadingWeek === wk ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <HelpCircle className="h-4 w-4" />
                    )}
                    {quizLoadingWeek === wk ? "Generating Quiz..." : "Play AI Quiz"}
                  </button>
                </div>

                {weekItem.activities?.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-400">
                    {weekItem.activities.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                )}

                {/* Interactive Quiz Panel */}
                {quizQuestions && quizQuestions.length > 0 && (
                  <div className={`${subCardClass} mt-5 space-y-4`}>
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-indigo-500">
                        Week {wk} Interactive AI Quiz
                      </h4>
                      {isSubmitted && (
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-500">
                          Score: {score} / {quizQuestions.length}
                        </span>
                      )}
                    </div>

                    {quizQuestions.map((q, qIdx) => (
                      <div key={qIdx} className="space-y-2 border-t border-slate-500/15 pt-3">
                        <p className="text-sm font-semibold">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(q.options || []).map((opt, oIdx) => {
                            const isPicked = userAns[qIdx] === opt;
                            const isCorrect = opt === q.correct_answer;

                            let btnStyle = darkMode
                              ? "border-slate-700 bg-slate-800 hover:border-indigo-500"
                              : "border-slate-200 bg-white hover:border-indigo-400";

                            if (isSubmitted) {
                              if (isCorrect) {
                                btnStyle = "border-emerald-500 bg-emerald-500/15 text-emerald-500";
                              } else if (isPicked && !isCorrect) {
                                btnStyle = "border-rose-500 bg-rose-500/15 text-rose-500";
                              }
                            } else if (isPicked) {
                              btnStyle = "border-indigo-500 bg-indigo-500/15 text-indigo-500";
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => handleSelectOption(wk, qIdx, opt)}
                                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${btnStyle}`}
                              >
                                <span>{opt}</span>
                                {isSubmitted && isCorrect && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                )}
                                {isSubmitted && isPicked && !isCorrect && (
                                  <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {isSubmitted && q.explanation && (
                          <p className="text-xs text-slate-400">
                            <strong>Explanation:</strong> {q.explanation}
                          </p>
                        )}
                      </div>
                    ))}

                    {!isSubmitted && (
                      <button
                        type="button"
                        onClick={() => handleSubmitQuiz(wk)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Submit & Grade Quiz
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* AI Co-Pilot Slide-Over Drawer (Faculty Only) */}
      {!isStudent && showCoPilot && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div
            className={`flex h-full w-full max-w-md flex-col p-6 shadow-2xl ${darkMode ? "bg-slate-900 text-white" : "bg-white text-slate-900"
              }`}
          >
            <div className="flex items-center justify-between border-b border-slate-500/20 pb-4">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-violet-500" />
                <h3 className="text-base font-bold">AI Curriculum Co-Pilot</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCoPilot(false)}
                className="rounded-lg p-1 hover:bg-slate-500/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
              <p className="text-xs text-slate-400">
                Tell the Co-Pilot how to refine this curriculum. It will rewrite the units/schedule
                and save automatically.
              </p>

              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Quick Prompts
                </span>
                {QUICK_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={coPilotLoading}
                    onClick={() => handleRefine(prompt)}
                    className={`block w-full rounded-xl border p-3 text-left text-xs transition ${darkMode
                        ? "border-slate-700 bg-slate-800 hover:border-violet-500"
                        : "border-slate-200 bg-slate-50 hover:border-violet-400"
                      }`}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRefine();
              }}
              className="mt-4 flex gap-2 border-t border-slate-500/20 pt-4"
            >
              <input
                type="text"
                placeholder="Ask Co-Pilot to modify this syllabus..."
                value={coPilotInput}
                onChange={(e) => setCoPilotInput(e.target.value)}
                disabled={coPilotLoading}
                className={inputClass}
              />
              <button
                type="submit"
                disabled={coPilotLoading || !coPilotInput.trim()}
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-violet-600 px-4 py-2 text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {coPilotLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}