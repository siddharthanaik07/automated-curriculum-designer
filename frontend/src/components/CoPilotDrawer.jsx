import { useState } from "react";
import { Bot, Send, X } from "lucide-react";
import { refineCurriculum } from "../api/curriculumApi";

const SUGGESTIONS = [
    "Make Week 3 and Week 4 more hands-on with coding labs",
    "Add a capstone mini-project using Docker and CI/CD",
    "Simplify the prerequisites for complete beginners",
];

export default function CoPilotDrawer({ curriculumId, onClose, onRefined, darkMode }) {
    const [instruction, setInstruction] = useState("");
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            text: "Hi! Tell me how you'd like to modify this curriculum (e.g., add a topic, adjust difficulty, or swap a project).",
        },
    ]);
    const [loading, setLoading] = useState(false);

    const sendInstruction = async (text) => {
        const trimmed = text.trim();
        if (!trimmed || loading) return;
        setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
        setInstruction("");
        setLoading(true);
        try {
            const updated = await refineCurriculum(curriculumId, trimmed);
            onRefined(updated);
            setMessages((prev) => [
                ...prev,
                { role: "assistant", text: "Done! I've updated the curriculum and saved the changes." },
            ]);
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { role: "assistant", text: `Error: ${err.message || "Could not refine curriculum."}` },
            ]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
            <div
                className={`flex h-full w-full max-w-md flex-col border-l shadow-2xl ${darkMode ? "border-slate-700 bg-slate-900 text-slate-100" : "border-slate-200 bg-white text-slate-900"
                    }`}
            >
                <div className="flex items-center justify-between border-b border-slate-500/20 px-5 py-4">
                    <div className="flex items-center gap-2">
                        <Bot className="h-5 w-5 text-indigo-500" />
                        <h3 className="text-sm font-bold">AI Curriculum Co-Pilot</h3>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-500/15">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-5">
                    {messages.map((m, idx) => (
                        <div
                            key={idx}
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${m.role === "user"
                                    ? "ml-auto bg-indigo-600 text-white"
                                    : darkMode
                                        ? "bg-slate-800 text-slate-200"
                                        : "bg-slate-100 text-slate-800"
                                }`}
                        >
                            {m.text}
                        </div>
                    ))}
                    {loading && (
                        <div className="text-xs italic text-indigo-500">Co-Pilot is rewriting your curriculum...</div>
                    )}
                </div>

                {/* Quick Prompts */}
                <div className="flex flex-wrap gap-1.5 border-t border-slate-500/15 px-4 py-2.5">
                    {SUGGESTIONS.map((s, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => sendInstruction(s)}
                            className="rounded-full bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-500 hover:bg-indigo-500/20"
                        >
                            {s}
                        </button>
                    ))}
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        sendInstruction(instruction);
                    }}
                    className="flex gap-2 border-t border-slate-500/20 p-4"
                >
                    <input
                        type="text"
                        value={instruction}
                        onChange={(e) => setInstruction(e.target.value)}
                        placeholder="Ask Co-Pilot to edit this course..."
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none ${darkMode ? "border-slate-700 bg-slate-800 text-white" : "border-slate-200 bg-slate-50 text-slate-900"
                            }`}
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="rounded-xl bg-indigo-600 px-3.5 py-2 text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                        <Send className="h-4 w-4" />
                    </button>
                </form>
            </div>
        </div>
    );
}