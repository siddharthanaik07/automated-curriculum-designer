import { useState } from "react";
import {
  Award,
  BookMarked,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  FileDown,
  FolderGit2,
  Layers,
  Sparkles,
  Wrench,
} from "lucide-react";
import { generateWeeklyQuiz } from "../api/curriculumApi";

const TABS = [
  { id: "all", label: "All Sections" },
  { id: "overview", label: "Overview" },
  { id: "outcomes", label: "Learning Outcomes" },
  { id: "units", label: "Units" },
  { id: "schedule", label: "Weekly Schedule" },
  { id: "assignments", label: "Assignments" },
  { id: "projects", label: "Mini-Projects" },
  { id: "skills", label: "Industry Skills" },
];

export default function CurriculumView({ curriculum, darkMode }) {
  const [activeTab, setActiveTab] = useState("all");
  const [quizzes, setQuizzes] = useState({});
  const [quizLoadingWeek, setQuizLoadingWeek] = useState(null);
  const [quizError, setQuizError] = useState("");

  if (!curriculum) return null;

  const {
    id,
    created_at,
    overview,
    learning_outcomes = [],
    units = [],
    weekly_schedule = [],
    assignments = [],
    mini_projects = [],
    industry_skills = {},
  } = curriculum;

  const show = (tabId) => activeTab === "all" || activeTab === tabId;

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(curriculum, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = (overview?.title || "curriculum")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    link.href = url;
    link.download = `${slug || "curriculum"}-${id || "export"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    setActiveTab("all");
    setTimeout(() => window.print(), 100);
  };

  const handleGenerateQuiz = async (weekItem) => {
    setQuizError("");
    setQuizLoadingWeek(weekItem.week);
    try {
      const quiz = await generateWeeklyQuiz({
        course_title: overview?.title || "Course",
        week: weekItem.week,
        unit_title: weekItem.unit_title,
        focus_topics: weekItem.focus_topics || [],
        difficulty_level: overview?.difficulty_level || "Intermediate",
      });
      setQuizzes((prev) => ({ ...prev, [weekItem.week]: quiz }));
    } catch (err) {
      setQuizError(err.message || "Failed to generate quiz.");
    } finally {
      setQuizLoadingWeek(null);
    }
  };

  const cardClass = darkMode
    ? "rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-sm text-slate-100"
    : "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-slate-900";

  const subCardClass = darkMode
    ? "rounded-xl border border-slate-700 bg-slate-900/50 p-4"
    : "rounded-xl border border-slate-200 bg-slate-50/60 p-4";

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-1 text-indigo-500">
                {overview?.difficulty_level}
              </span>
              <span className="rounded-full bg-slate-500/15 px-2.5 py-1">
                {overview?.duration_weeks} Weeks
              </span>
              <span className="rounded-full bg-slate-500/15 px-2.5 py-1">
                {overview?.weekly_hours} hrs/week
              </span>
              {id && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-500">
                  Saved #{id}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{overview?.title}</h2>
            {overview?.subtitle && <p className="text-base text-slate-400">{overview.subtitle}</p>}
            {created_at && (
              <p className="text-xs text-slate-400">
                Generated {new Date(created_at).toLocaleString()}
              </p>
            )}
          </div>

          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${darkMode
                  ? "border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <FileDown className="h-4 w-4" />
              Download PDF
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="no-print mt-5 flex flex-wrap gap-1.5 border-t border-slate-200/40 pt-4">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : darkMode
                    ? "bg-slate-700 text-slate-300 hover:bg-slate-600"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview */}
      {show("overview") && overview && (
        <section className={cardClass}>
          <SectionHeader icon={BookMarked} title="Course Overview" />
          <p className="mt-3 leading-relaxed opacity-90">{overview.summary}</p>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <InfoCard label="Target Audience" value={overview.target_audience} subCardClass={subCardClass} />
            <InfoCard label="Prerequisites" value={overview.prerequisites || "None specified"} subCardClass={subCardClass} />
            <InfoCard label="Teaching Methodology" value={overview.teaching_methodology} subCardClass={subCardClass} />
          </div>
        </section>
      )}

      {/* Learning Outcomes */}
      {show("outcomes") && (
        <section className={cardClass}>
          <SectionHeader icon={Award} title="Learning Outcomes" count={learning_outcomes.length} />
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {learning_outcomes.map((item, idx) => (
              <div key={`${item.code}-${idx}`} className={`flex items-start gap-3 ${subCardClass}`}>
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-indigo-500">
                      {item.code}
                    </span>
                    <span className="rounded-md bg-slate-500/15 px-2 py-0.5 text-[11px] font-medium">
                      {item.blooms_level}
                    </span>
                  </div>
                  <p className="mt-1 text-sm opacity-90">{item.outcome}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Units */}
      {show("units") && (
        <section className={cardClass}>
          <SectionHeader icon={Layers} title="Course Units" count={units.length} />
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {units.map((unit) => (
              <div key={unit.unit_number} className={subCardClass}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                    Unit {unit.unit_number}
                  </span>
                  <span className="rounded-full bg-slate-500/15 px-2.5 py-0.5 text-xs font-medium">
                    {unit.estimated_hours} hrs
                  </span>
                </div>
                <h4 className="mt-1 text-base font-semibold">{unit.title}</h4>
                <p className="mt-1.5 text-sm opacity-80">{unit.description}</p>
                {unit.topics?.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {unit.topics.map((topic, idx) => (
                      <li
                        key={idx}
                        className="rounded-md bg-indigo-500/15 px-2 py-1 text-xs font-medium text-indigo-400"
                      >
                        {topic}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Weekly Schedule + Quiz Generator */}
      {show("schedule") && (
        <section className={cardClass}>
          <SectionHeader icon={Calendar} title="Weekly Schedule" count={weekly_schedule.length} />
          {quizError && (
            <p className="mt-3 rounded-lg bg-rose-500/15 p-2.5 text-xs text-rose-500">{quizError}</p>
          )}
          <div className="mt-4 space-y-3">
            {weekly_schedule.map((item) => {
              const weekQuiz = quizzes[item.week];
              return (
                <div key={item.week} className={subCardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">
                        Week {item.week}
                      </span>
                      <h4 className="text-sm font-semibold">{item.unit_title}</h4>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleGenerateQuiz(item)}
                      disabled={quizLoadingWeek === item.week}
                      className="no-print inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/15 px-3 py-1.5 text-xs font-semibold text-indigo-500 transition hover:bg-indigo-600 hover:text-white disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {quizLoadingWeek === item.week
                        ? "Generating Quiz..."
                        : weekQuiz
                          ? "Regenerate Quiz"
                          : "Generate Quiz"}
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                    <BulletList title="Focus Topics" items={item.focus_topics} />
                    <BulletList title="Learning Activities" items={item.learning_activities} />
                    <BulletList title="Deliverables" items={item.deliverables} />
                  </div>

                  {/* Generated Weekly Quiz Panel */}
                  {weekQuiz && (
                    <div className="mt-4 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                        Week {item.week} AI Quiz (5 MCQs)
                      </h5>
                      <ol className="mt-3 space-y-3 text-xs">
                        {weekQuiz.questions.map((q, qIdx) => (
                          <li key={qIdx} className="space-y-1">
                            <p className="font-semibold">
                              {qIdx + 1}. {q.question}
                            </p>
                            <ul className="grid grid-cols-1 gap-1 pl-3 sm:grid-cols-2">
                              {q.options.map((opt, oIdx) => (
                                <li
                                  key={oIdx}
                                  className={
                                    opt === q.correct_answer
                                      ? "font-semibold text-emerald-500"
                                      : "opacity-80"
                                  }
                                >
                                  • {opt}
                                </li>
                              ))}
                            </ul>
                            <p className="pl-3 text-[11px] italic opacity-75">
                              Answer: {q.correct_answer} — {q.explanation}
                            </p>
                          </li>
                        ))}
                      </ol>
                      {weekQuiz.mini_assignment && (
                        <div className="mt-3 border-t border-indigo-500/20 pt-2 text-xs">
                          <span className="font-bold text-indigo-500">Mini-Assignment: </span>
                          {weekQuiz.mini_assignment}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Assignments */}
      {show("assignments") && (
        <section className={cardClass}>
          <SectionHeader icon={ClipboardList} title="Assignments" count={assignments.length} />
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {assignments.map((asgn, idx) => (
              <div key={idx} className={subCardClass}>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-500">
                    {asgn.type}
                  </span>
                  <span className="text-xs font-medium text-slate-400">Week {asgn.week}</span>
                </div>
                <h4 className="mt-2 text-base font-semibold">{asgn.title}</h4>
                <p className="mt-1 text-sm opacity-80">{asgn.description}</p>
                <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <BulletList title="Deliverables" items={asgn.deliverables} />
                  <BulletList title="Evaluation Criteria" items={asgn.evaluation_criteria} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mini-Projects */}
      {show("projects") && (
        <section className={cardClass}>
          <SectionHeader icon={FolderGit2} title="Mini-Projects" count={mini_projects.length} />
          <div className="mt-4 space-y-4">
            {mini_projects.map((proj, idx) => (
              <div key={idx} className={subCardClass}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base font-semibold">{proj.title}</h4>
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-500">
                    {proj.unit_alignment}
                  </span>
                </div>
                <p className="mt-1.5 text-sm opacity-85">{proj.description}</p>
                {proj.tech_stack?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {proj.tech_stack.map((tech, tIdx) => (
                      <span
                        key={tIdx}
                        className="rounded-md bg-slate-500/15 px-2 py-0.5 text-xs font-medium"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
                  <BulletList title="Objectives" items={proj.objectives} />
                  <BulletList title="Milestones" items={proj.milestones} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Industry Skills */}
      {show("skills") && (
        <section className={cardClass}>
          <SectionHeader icon={Briefcase} title="Industry Skills & Career Alignment" />
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <SkillGroup icon={Wrench} title="Technical Skills" items={industry_skills.technical_skills} subCardClass={subCardClass} />
            <SkillGroup icon={Layers} title="Tools & Frameworks" items={industry_skills.tools_and_frameworks} subCardClass={subCardClass} />
            <SkillGroup icon={Award} title="Professional / Soft Skills" items={industry_skills.soft_skills} subCardClass={subCardClass} />
            <SkillGroup icon={Briefcase} title="Target Job Roles" items={industry_skills.target_roles} subCardClass={subCardClass} />
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeader({ icon: Icon, title, count }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-200/40 pb-3">
      <div className="flex items-center gap-2">
        <Icon className="h-5 w-5 text-indigo-500" />
        <h3 className="text-lg font-semibold">{title}</h3>
      </div>
      {typeof count === "number" && (
        <span className="rounded-full bg-slate-500/15 px-2.5 py-0.5 text-xs font-semibold">
          {count}
        </span>
      )}
    </div>
  );
}

function InfoCard({ label, value, subCardClass }) {
  return (
    <div className={subCardClass}>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  );
}

function BulletList({ title, items = [] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</div>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 opacity-90">
        {items.map((entry, idx) => (
          <li key={idx}>{entry}</li>
        ))}
      </ul>
    </div>
  );
}

function SkillGroup({ icon: Icon, title, items = [], subCardClass }) {
  return (
    <div className={subCardClass}>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 text-indigo-500" />
        {title}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((skill, idx) => (
          <span
            key={idx}
            className="rounded-lg bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-400"
          >
            {skill}
          </span>
        ))}
      </div>
    </div>
  );
}