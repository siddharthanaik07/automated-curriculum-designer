import { useState } from "react";
import { ShieldCheck, CheckCircle2, AlertTriangle, Lightbulb, Upload } from "lucide-react";
import { analyzeSyllabusGap, extractSyllabus } from "../api/curriculumApi";

export default function GapAnalyzerView({ darkMode }) {
    const [courseTitle, setCourseTitle] = useState("");
    const [targetRole, setTargetRole] = useState("Full-Stack Software Engineer");
    const [syllabusText, setSyllabusText] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setError("");
        try {
            const data = await extractSyllabus(file);
            setSyllabusText(data.text || "");
        } catch (err) {
            setError(err.message || "Failed to extract syllabus file.");
        }
    };

    const handleAnalyze = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const res = await analyzeSyllabusGap({
                course_title: courseTitle,
                target_role: targetRole,
                syllabus_text: syllabusText,
            });
            setResult(res);
        } catch (err) {
            setError(err.message || "Gap analysis failed.");
        } finally {
            setLoading(false);
        }
    };

    const card = darkMode
        ? "rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-sm"
        : "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

    const inputCls = `mt-1 w-full rounded-xl border px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none ${darkMode ? "border-slate-600 bg-slate-900 text-slate-100" : "border-slate-200 bg-slate-50 text-slate-900"
        }`;

    return (
        <div className="space-y-6">
            <div className={card}>
                <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-indigo-500" />
                    <h2 className="text-xl font-bold">Syllabus Gap & Industry Readiness Analyzer</h2>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                    Paste or upload a college syllabus to benchmark it against 2026 industry hiring standards.
                </p>

                <form onSubmit={handleAnalyze} className="mt-5 space-y-4">
                    {error && <div className="rounded-xl bg-rose-500/15 p-3 text-xs text-rose-500">{error}</div>}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="text-xs font-semibold">Course Title</label>
                            <input
                                type="text"
                                required
                                value={courseTitle}
                                onChange={(e) => setCourseTitle(e.target.value)}
                                placeholder="e.g., Operating Systems / Web Technologies"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="text-xs font-semibold">Target Industry Role</label>
                            <input
                                type="text"
                                required
                                value={targetRole}
                                onChange={(e) => setTargetRole(e.target.value)}
                                placeholder="e.g., Backend Engineer, ML Engineer"
                                className={inputCls}
                            />
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold">College Syllabus Text</label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-indigo-500 hover:underline">
                                <Upload className="h-3.5 w-3.5" />
                                Upload PDF / TXT
                                <input type="file" accept=".pdf,.txt" onChange={handleFileUpload} className="hidden" />
                            </label>
                        </div>
                        <textarea
                            required
                            rows={6}
                            value={syllabusText}
                            onChange={(e) => setSyllabusText(e.target.value)}
                            placeholder="Paste your unit-wise college syllabus here..."
                            className={inputCls}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                    >
                        {loading ? "Auditing Syllabus with Groq AI..." : "Run Industry Readiness Audit"}
                    </button>
                </form>
            </div>

            {result && (
                <div className={`${card} space-y-5`}>
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-500/20 pb-4">
                        <div>
                            <h3 className="text-lg font-bold">Industry Readiness Report</h3>
                            <p className="mt-1 text-sm opacity-85">{result.summary}</p>
                        </div>
                        <div className="flex flex-col items-center rounded-2xl bg-indigo-500/15 px-6 py-3">
                            <span className="text-3xl font-extrabold text-indigo-500">{result.readiness_score}%</span>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Readiness Score</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <AuditList icon={CheckCircle2} color="text-emerald-500" title="Strengths" items={result.strengths} darkMode={darkMode} />
                        <AuditList icon={AlertTriangle} color="text-rose-500" title="Missing Modern Skills" items={result.missing_skills} darkMode={darkMode} />
                        <AuditList icon={AlertTriangle} color="text-amber-500" title="Outdated / Legacy Topics" items={result.outdated_topics} darkMode={darkMode} />
                        <AuditList icon={Lightbulb} color="text-indigo-500" title="Recommended Additions" items={result.recommended_additions} darkMode={darkMode} />
                    </div>
                </div>
            )}
        </div>
    );
}

function AuditList({ icon: Icon, color, title, items = [], darkMode }) {
    return (
        <div className={`rounded-xl border p-4 ${darkMode ? "border-slate-700 bg-slate-900/50" : "border-slate-200 bg-slate-50"}`}>
            <div className={`flex items-center gap-2 text-sm font-semibold ${color}`}>
                <Icon className="h-4 w-4" /> {title}
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs opacity-90">
                {items.length ? items.map((it, i) => <li key={i}>{it}</li>) : <li>None identified.</li>}
            </ul>
        </div>
    );
}