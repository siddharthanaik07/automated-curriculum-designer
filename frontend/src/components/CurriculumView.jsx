import { useState } from "react";
import {
  Award,
  BookMarked,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  FolderGit2,
  Layers,
  Printer,
  Wrench,
} from "lucide-react";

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

export default function CurriculumView({ curriculum }) {
  const [activeTab, setActiveTab] = useState("all");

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
    const blob = new Blob([JSON.stringify(curriculum, null, 2)], {
      type: "application/json",
    });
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

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700">
                {overview?.difficulty_level}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                {overview?.duration_weeks} Weeks
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                {overview?.weekly_hours} hrs/week
              </span>
              {id && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  Saved #{id}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {overview?.title}
            </h2>
            {overview?.subtitle && (
              <p className="text-base text-slate-600">{overview.subtitle}</p>
            )}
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="no-print mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow-xs"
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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={BookMarked} title="Course Overview" />
          <p className="mt-3 leading-relaxed text-slate-700">{overview.summary}</p>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <InfoCard label="Target Audience" value={overview.target_audience} />
            <InfoCard label="Prerequisites" value={overview.prerequisites || "None specified"} />
            <InfoCard label="Teaching Methodology" value={overview.teaching_methodology} />
          </div>
        </section>
      )}

      {/* Learning Outcomes */}
      {show("outcomes") && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={Award} title="Learning Outcomes" count={learning_outcomes.length} />
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {learning_outcomes.map((item, idx) => (
              <div
                key={`${item.code}-${idx}`}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                      {item.code}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                      {item.blooms_level}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-800">{item.outcome}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Units */}
      {show("units") && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={Layers} title="Course Units" count={units.length} />
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {units.map((unit) => (
              <div
                key={unit.unit_number}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-200"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Unit {unit.unit_number}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {unit.estimated_hours} hrs
                  </span>
                </div>
                <h4 className="mt-1 text-base font-semibold text-slate-900">{unit.title}</h4>
                <p className="mt-1.5 text-sm text-slate-600">{unit.description}</p>
                {unit.topics?.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {unit.topics.map((topic, idx) => (
                      <li
                        key={idx}
                        className="rounded-md bg-indigo-50/70 px-2 py-1 text-xs font-medium text-indigo-800"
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

      {/* Weekly Schedule */}
      {show("schedule") && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={Calendar} title="Weekly Schedule" count={weekly_schedule.length} />
          <div className="mt-4 space-y-3">
            {weekly_schedule.map((item) => (
              <div
                key={item.week}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">
                      Week {item.week}
                    </span>
                    <h4 className="text-sm font-semibold text-slate-900">{item.unit_title}</h4>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                  <BulletList title="Focus Topics" items={item.focus_topics} />
                  <BulletList title="Learning Activities" items={item.learning_activities} />
                  <BulletList title="Deliverables" items={item.deliverables} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Assignments */}
      {show("assignments") && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={ClipboardList} title="Assignments" count={assignments.length} />
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {assignments.map((asgn, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {asgn.type}
                  </span>
                  <span className="text-xs font-medium text-slate-500">Week {asgn.week}</span>
                </div>
                <h4 className="mt-2 text-base font-semibold text-slate-900">{asgn.title}</h4>
                <p className="mt-1 text-sm text-slate-600">{asgn.description}</p>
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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={FolderGit2} title="Mini-Projects" count={mini_projects.length} />
          <div className="mt-4 space-y-4">
            {mini_projects.map((proj, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/40 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base font-semibold text-slate-900">{proj.title}</h4>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {proj.unit_alignment}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-700">{proj.description}</p>

                {proj.tech_stack?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {proj.tech_stack.map((tech, tIdx) => (
                      <span
                        key={tIdx}
                        className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200"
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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeader icon={Briefcase} title="Industry Skills &amp; Career Alignment" />
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <SkillGroup
              icon={Wrench}
              title="Technical Skills"
              items={industry_skills.technical_skills}
              badgeClass="bg-indigo-50 text-indigo-800"
            />
            <SkillGroup
              icon={Layers}
              title="Tools & Frameworks"
              items={industry_skills.tools_and_frameworks}
              badgeClass="bg-emerald-50 text-emerald-800"
            />
            <SkillGroup
              icon={Award}
              title="Professional / Soft Skills"
              items={industry_skills.soft_skills}
              badgeClass="bg-amber-50 text-amber-800"
            />
            <SkillGroup
              icon={Briefcase}
              title="Target Job Roles"
              items={industry_skills.target_roles}
              badgeClass="bg-slate-100 text-slate-800"
            />
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeader({ icon: Icon, title, count }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
      <div className="flex items-center gap-2">
        <Icon className="h-5 w-5 text-indigo-600" />
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      </div>
      {typeof count === "number" && (
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
          {count}
        </span>
      )}
    </div>
  );
}

function InfoCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 text-sm text-slate-800">{value}</div>
    </div>
  );
}

function BulletList({ title, items = [] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</div>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
        {items.map((entry, idx) => (
          <li key={idx}>{entry}</li>
        ))}
      </ul>
    </div>
  );
}

function SkillGroup({ icon: Icon, title, items = [], badgeClass }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Icon className="h-4 w-4 text-indigo-600" />
        {title}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((skill, idx) => (
          <span
            key={idx}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ${badgeClass}`}
          >
            {skill}
          </span>
        ))}
      </div>
    </div>
  );
}
