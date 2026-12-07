import { useState } from "react";
import { Database, Trash2, Clock, Search, X } from "lucide-react";
import { searchCurriculaSemantic } from "../api/curriculumApi";

export default function HistorySidebar({
  items,
  selectedId,
  onSelect,
  onDelete,
  loadingId,
  darkMode,
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const data = await searchCurriculaSemantic(trimmed);
      setSearchResults(data?.results || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => {
    setQuery("");
    setSearchResults(null);
  };

  const cardBg = darkMode
    ? "border-slate-700 bg-slate-800 text-slate-100"
    : "border-slate-200 bg-white text-slate-900";

  return (
    <aside className={`no-print rounded-2xl border p-5 shadow-sm ${cardBg}`}>
      <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm font-semibold">Saved Curricula</h2>
        </div>
        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs font-semibold text-indigo-500">
          {items.length}
        </span>
      </div>

      {/* ChromaDB Semantic Search Bar */}
      <form onSubmit={handleSearch} className="mt-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Semantic search (ChromaDB)..."
            className={`w-full rounded-xl border py-1.5 pl-8 pr-7 text-xs focus:border-indigo-500 focus:outline-none ${darkMode
                ? "border-slate-600 bg-slate-900 text-slate-100 placeholder:text-slate-400"
                : "border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400"
              }`}
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>

      {/* Search Results View */}
      {searchResults !== null ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-indigo-500">
            <span>{searching ? "Searching vectors..." : `Vector matches (${searchResults.length})`}</span>
            <button type="button" onClick={clearSearch} className="underline">
              Show all
            </button>
          </div>
          {searchResults.length === 0 ? (
            <p className="text-xs text-slate-400">No semantic matches found.</p>
          ) : (
            <ul className="space-y-2">
              {searchResults.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(Number(m.id))}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${darkMode
                        ? "border-slate-700 bg-slate-900/60 hover:border-indigo-500"
                        : "border-slate-200 bg-indigo-50/40 hover:border-indigo-300"
                      }`}
                  >
                    <div className="truncate text-xs font-semibold">{m.title}</div>
                    <div className="mt-1 text-[11px] text-emerald-600">
                      Similarity: {Math.max(0, Math.round(m.similarity_score * 100))}%
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          No saved curricula yet. Generate a course syllabus to store it in{" "}
          <code className="rounded bg-slate-500/15 px-1 py-0.5">curriculum.db</code>.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => {
            const isActive = item.id === selectedId;
            return (
              <li
                key={item.id}
                className={`group rounded-xl border p-3 transition ${isActive
                    ? "border-indigo-500 bg-indigo-500/10"
                    : darkMode
                      ? "border-slate-700 bg-slate-900/40 hover:border-slate-600"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    disabled={loadingId === item.id}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-semibold">{item.course_title}</div>
                    <div className="mt-1 truncate text-xs text-slate-400">
                      {item.target_audience}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-400">
                      <span className="rounded bg-slate-500/15 px-1.5 py-0.5">
                        {item.difficulty_level}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {item.duration_weeks}w
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    title="Delete curriculum"
                    onClick={() => onDelete(item.id)}
                    className="rounded-lg p-1.5 text-slate-400 opacity-75 transition hover:bg-rose-500/15 hover:text-rose-500 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}