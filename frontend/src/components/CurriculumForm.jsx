import { useRef, useState } from "react";
import { Sparkles, Clock, BookOpen, Users, Layers, FileText, Upload, X } from "lucide-react";
import { extractSyllabus } from "../api/curriculumApi";

const PRESETS = [
  {
    label: "Generative AI & LLMOps",
    data: {
      course_title: "Applied Generative AI & Production LLMOps",
      target_audience: "Software Engineers & Data Practitioners",
      difficulty_level: "Intermediate",
      duration_weeks: 8,
      weekly_hours: 6,
      prerequisites: "Python programming, REST APIs, and basic ML concepts",
      focus_areas: "Prompt engineering, RAG pipelines, structured outputs, evaluation, and FastAPI deployment",
    },
  },
  {
    label: "Full-Stack TypeScript",
    data: {
      course_title: "Modern Full-Stack Web Engineering",
      target_audience: "Computer Science Undergraduates",
      difficulty_level: "Beginner",
      duration_weeks: 10,
      weekly_hours: 8,
      prerequisites: "Basic programming logic and HTML/CSS familiarity",
      focus_areas: "React, Tailwind CSS, RESTful backend APIs, relational databases, and testing",
    },
  },
  {
    label: "Cloud & Kubernetes",
    data: {
      course_title: "Cloud-Native Microservices & DevOps",
      target_audience: "Backend Developers & SREs",
      difficulty_level: "Advanced",
      duration_weeks: 6,
      weekly_hours: 6,
      prerequisites: "Linux CLI, Docker containers, and CI/CD fundamentals",
      focus_areas: "Kubernetes orchestration, observability, IaC with Terraform, and zero-downtime rollouts",
    },
  },
];

export default function CurriculumForm({ form, onChange, onSubmit, loading }) {
  const fileInputRef = useRef(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState("");

  const applyPreset = (presetData) => {
    onChange({
      ...presetData,
      college_syllabus: form.college_syllabus || "",
    });
  };

  const handleField = (field) => (e) => {
    const value =
      field === "duration_weeks" || field === "weekly_hours"
        ? Number(e.target.value)
        : e.target.value;
    onChange({ ...form, [field]: value });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractError("");
    setExtracting(true);
    try {
      const result = await extractSyllabus(file);
      onChange({ ...form, college_syllabus: result.text || "" });
      setUploadedFileName(file.name);
    } catch (err) {
      setExtractError(err.message || "Failed to extract syllabus text.");
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  };

  const handleClearSyllabus = () => {
    setUploadedFileName("");
    setExtractError("");
    onChange({ ...form, college_syllabus: "" });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Course Requirements</h2>
          <p className="text-sm text-slate-500">
            Specify your syllabus parameters and generate a structured, industry-aligned curriculum.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Presets:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={loading}
              onClick={() => applyPreset(preset.data)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-5 space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <BookOpen className="h-4 w-4 text-indigo-500" />
              Course Title or Topic <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={form.course_title}
              onChange={handleField("course_title")}
              placeholder="e.g., Applied Generative AI & Production LLMOps"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Users className="h-4 w-4 text-indigo-500" />
              Target Audience <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={form.target_audience}
              onChange={handleField("target_audience")}
              placeholder="e.g., Undergraduate CS Students, Software Engineers"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Layers className="h-4 w-4 text-indigo-500" />
              Difficulty Level
            </label>
            <select
              value={form.difficulty_level}
              onChange={handleField("difficulty_level")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Clock className="h-4 w-4 text-indigo-500" />
              Duration (Weeks)
            </label>
            <input
              type="number"
              min={1}
              max={52}
              required
              value={form.duration_weeks}
              onChange={handleField("duration_weeks")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Clock className="h-4 w-4 text-indigo-500" />
              Weekly Commitment (Hours)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              required
              value={form.weekly_hours}
              onChange={handleField("weekly_hours")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Prerequisites (Optional)
            </label>
            <input
              type="text"
              value={form.prerequisites}
              onChange={handleField("prerequisites")}
              placeholder="e.g., Basic Python, SQL, and Git"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Focus Areas &amp; Learning Goals (Optional)
            </label>
            <input
              type="text"
              value={form.focus_areas}
              onChange={handleField("focus_areas")}
              placeholder="e.g., Hands-on projects, industry tools, evaluation"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                  <FileText className="h-4 w-4 text-indigo-500" />
                  College Syllabus (Optional)
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  Upload a .pdf or .txt syllabus or paste it below. Edit out any deleted/unwanted topics — the AI will strictly follow only what remains.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleFileChange}
                  disabled={loading || extracting}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={loading || extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {extracting ? "Extracting..." : "Upload .pdf / .txt"}
                </button>
                {form.college_syllabus && (
                  <button
                    type="button"
                    disabled={loading || extracting}
                    onClick={handleClearSyllabus}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {uploadedFileName && (
              <p className="mt-2 text-xs font-medium text-emerald-700">
                Extracted text from {uploadedFileName} — you can edit it below before generating.
              </p>
            )}

            {extractError && (
              <p className="mt-2 text-xs font-medium text-rose-600">{extractError}</p>
            )}

            <textarea
              rows={5}
              value={form.college_syllabus || ""}
              onChange={handleField("college_syllabus")}
              placeholder="Paste your college syllabus units/topics here, or upload a .pdf / .txt file above..."
              className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Generating Curriculum..." : "Generate Curriculum"}
          </button>
        </div>
      </form>
    </section>
  );
}
