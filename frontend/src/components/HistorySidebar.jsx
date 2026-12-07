import { Database, Trash2, Clock } from "lucide-react";

export default function HistorySidebar({
  items,
  selectedId,
  onSelect,
  onDelete,
  loadingId,
}) {
  return (
    <aside className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-900">Saved Curricula</h2>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          No saved curricula yet. Generate a course syllabus to store it in{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-700">curriculum.db</code>.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => {
            const isActive = item.id === selectedId;
            return (
              <li
                key={item.id}
                className={`group rounded-xl border p-3 transition ${
                  isActive
                    ? "border-indigo-300 bg-indigo-50/70"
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
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {item.course_title}
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-500">
                      {item.target_audience}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-500">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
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
                    className="rounded-lg p-1.5 text-slate-400 opacity-75 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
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
