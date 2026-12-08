import { BookOpen, Clock, Layers, Plus, ShieldCheck, Sparkles, ArrowRight } from "lucide-react";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    PieChart,
    Pie,
    Cell,
} from "recharts";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899"];

export default function DashboardView({ items, onNavigate, onSelectCourse, darkMode }) {
    const totalCourses = items.length;
    const totalWeeks = items.reduce((sum, i) => sum + (i.duration_weeks || 0), 0);
    const avgWeeks = totalCourses ? Math.round(totalWeeks / totalCourses) : 0;

    const difficultyCounts = ["Beginner", "Intermediate", "Advanced"].map((level) => ({
        name: level,
        value: items.filter((i) => i.difficulty_level?.toLowerCase() === level.toLowerCase()).length,
    })).filter((d) => d.value > 0);

    const durationChartData = items.slice(0, 6).map((i) => ({
        name: i.course_title.length > 14 ? i.course_title.slice(0, 14) + "…" : i.course_title,
        weeks: i.duration_weeks,
    }));

    const card = darkMode
        ? "rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-sm"
        : "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

    return (
        <div className="space-y-6">
            {/* Welcome Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Welcome to CurricuForge Studio</h2>
                        <p className="mt-1 text-sm text-indigo-100">
                            Design industry-ready syllabi, audit college courses, and generate interactive assessments.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => onNavigate("studio")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
                        >
                            <Plus className="h-4 w-4" />
                            New Curriculum
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigate("gap")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/40 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/30 transition hover:bg-indigo-500/60"
                        >
                            <ShieldCheck className="h-4 w-4" />
                            Audit Syllabus
                        </button>
                    </div>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <KpiCard icon={BookOpen} label="Total Curricula" value={totalCourses} sub="Saved in SQLite & ChromaDB" card={card} />
                <KpiCard icon={Clock} label="Total Weeks Designed" value={`${totalWeeks}w`} sub="Across all courses" card={card} />
                <KpiCard icon={Layers} label="Avg. Course Length" value={`${avgWeeks} weeks`} sub="Structured schedules" card={card} />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className={`${card} lg:col-span-7`}>
                    <h3 className="text-sm font-semibold">Course Duration Overview (Weeks)</h3>
                    {durationChartData.length === 0 ? (
                        <p className="mt-8 text-center text-xs text-slate-400">Generate courses to see analytics.</p>
                    ) : (
                        <div className="mt-4 h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={durationChartData}>
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: darkMode ? "#94a3b8" : "#64748b" }} />
                                    <YAxis tick={{ fontSize: 11, fill: darkMode ? "#94a3b8" : "#64748b" }} />
                                    <Tooltip />
                                    <Bar dataKey="weeks" fill="#6366f1" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                <div className={`${card} lg:col-span-5`}>
                    <h3 className="text-sm font-semibold">Difficulty Distribution</h3>
                    {difficultyCounts.length === 0 ? (
                        <p className="mt-8 text-center text-xs text-slate-400">No data yet.</p>
                    ) : (
                        <div className="mt-4 h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={difficultyCounts} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label>
                                        {difficultyCounts.map((_, idx) => (
                                            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </div>

            {/* Recent Courses */}
            <div className={card}>
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Recent Curricula</h3>
                    <button
                        type="button"
                        onClick={() => onNavigate("library")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-500 hover:underline"
                    >
                        View All <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                </div>
                {items.length === 0 ? (
                    <div className="mt-6 text-center text-xs text-slate-400">
                        <Sparkles className="mx-auto mb-2 h-6 w-6 opacity-50" />
                        No curricula yet. Click <strong>New Curriculum</strong> to start.
                    </div>
                ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                        {items.slice(0, 3).map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectCourse(item.id)}
                                className={`rounded-xl border p-4 text-left transition ${darkMode
                                        ? "border-slate-700 bg-slate-900/50 hover:border-indigo-500"
                                        : "border-slate-200 bg-slate-50/70 hover:border-indigo-300"
                                    }`}
                            >
                                <div className="truncate text-sm font-semibold">{item.course_title}</div>
                                <div className="mt-1 truncate text-xs text-slate-400">{item.target_audience}</div>
                                <div className="mt-3 flex items-center gap-2 text-[11px] font-medium">
                                    <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-indigo-500">{item.difficulty_level}</span>
                                    <span className="text-slate-400">{item.duration_weeks} weeks</span>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function KpiCard({ icon: Icon, label, value, sub, card }) {
    return (
        <div className={card}>
            <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{label}</span>
                <div className="rounded-lg bg-indigo-500/15 p-2 text-indigo-500">
                    <Icon className="h-4 w-4" />
                </div>
            </div>
            <div className="mt-2 text-2xl font-bold">{value}</div>
            <div className="mt-1 text-[11px] text-slate-400">{sub}</div>
        </div>
    );
}