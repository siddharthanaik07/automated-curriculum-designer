import { useState } from "react";
import { Search, X, Clock, Trash2, BookOpen } from "lucide-react";
import { searchCurriculaSemantic } from "../api/curriculumApi";

export default function LibraryView({ items, onSelect, onDelete, loadingId, darkMode }) {
    const [query, setQuery] = useState("");
    const [difficulty, setDifficulty] = useState("All");
    const [searching, setSearching] = useState(false);
    const [semanticMatches, setSemanticMatches] = useState(null);

    const handleSemanticSearch = async (e) => {
        e.preventDefault();
        if (!query.trim()) {
            setSemanticMatches(null);
            return;
        }
        setSearching(true);
        try {
            const data = await searchCurriculaSemantic(query.trim());
            setSemanticMatches(data?.results || []);
        } catch {
            setSemanticMatches([]);
        } finally {
            setSearching(false);
        }
    };

    const clearSearch = () => {
        setQuery("");
        setSemanticMatches(null);
    };

    const filtered = items.filter(
        (i) => difficulty === "All" || i.difficulty_level?.toLowerCase() === difficulty.toLowerCase()
    );

    const card = darkMode
        ? "rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-sm"
        : "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

    return (
        <div className="space-y-6">
            <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="text-xl font-bold">Curriculum Library</h2>
                        <p className="text-xs text-slate-400">Browse saved courses or search semantically with ChromaDB vectors.</p>
                    </div>
                    <div className="flex gap-1.5">
                        {["All", "Beginner", "Intermediate", "Advanced"].map((lvl) => (
                            <button
                                key={lvl}
                                type="button"
                                onClick={() => setDifficulty(lvl)}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${difficulty === lvl
                                        ? "bg-indigo-600 text-white"
                                        : darkMode
                                            ? "bg-slate-700 text-slate-300 hover:bg-slate-600"
                                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                            >
                                {lvl}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Full-Width ChromaDB Search */}
                <form onSubmit={handleSemanticSearch} className="mt-4 flex gap-2">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Semantic search by concept (e.g., 'backend APIs', 'neural networks', 'cloud deployment')..."
                            className={`w-full rounded-xl border py-2 pl-9 pr-8 text-sm focus:border-indigo-500 focus:outline-none ${darkMode
                                    ? "border-slate-600 bg-slate-900 text-slate-100"
                                    : "border-slate-200 bg-slate-50 text-slate-900"
                                }`}
                        />
                        {query && (
                            <button type="button" onClick={clearSearch} className="absolute right-2.5 top-2.5 text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                    <button
                        type="submit"
                        disabled={searching}
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                        {searching ? "Searching..." : "Vector Search"}
                    </button>
                </form>
            </div>

            {/* Results Grid */}
            {semanticMatches !== null ? (
                <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-indigo-500">
                        <span>ChromaDB Semantic Matches ({semanticMatches.length})</span>
                        <button type="button" onClick={clearSearch} className="underline">Clear Search</button>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {semanticMatches.map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => onSelect(Number(m.id))}
                                className={`${card} text-left transition hover:border-indigo-500`}
                            >
                                <div className="text-sm font-bold">{m.title}</div>
                                <div className="mt-2 inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-500">
                                    {Math.max(0, Math.round(m.similarity_score * 100))}% Match
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            ) : filtered.length === 0 ? (
                <div className={`${card} py-12 text-center`}>
                    <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-sm text-slate-400">No curricula found matching this filter.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((item) => (
                        <div key={item.id} className={`${card} flex flex-col justify-between transition hover:border-indigo-500`}>
                            <button
                                type="button"
                                disabled={loadingId === item.id}
                                onClick={() => onSelect(item.id)}
                                className="text-left"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-500">
                                        {item.difficulty_level}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                        <Clock className="h-3.5 w-3.5" /> {item.duration_weeks}w
                                    </span>
                                </div>
                                <h3 className="mt-3 text-base font-bold">{item.course_title}</h3>
                                <p className="mt-1 text-xs text-slate-400">{item.target_audience}</p>
                            </button>

                            <div className="mt-4 flex items-center justify-between border-t border-slate-500/15 pt-3 text-xs">
                                <button
                                    type="button"
                                    onClick={() => onSelect(item.id)}
                                    className="font-semibold text-indigo-500 hover:underline"
                                >
                                    Open Workspace →
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDelete(item.id)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}