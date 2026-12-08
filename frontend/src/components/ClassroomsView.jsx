import { useEffect, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import {
    BarChart3,
    Bell,
    BookOpen,
    Check,
    ClipboardList,
    Copy,
    ExternalLink,
    KeyRound,
    Loader2,
    PlusCircle,
    Send,
    Sparkles,
    Trash2,
    UserMinus,
    Users,
} from "lucide-react";
import {
    createAnnouncement,
    createClassroom,
    generateUnitAssignment,
    getClassroomAnalytics,
    getClassroomRoster,
    getCurriculum,
    joinClassroom,
    listAnnouncements,
    listAssignmentSubmissions,
    listClassroomAssignments,
    listClassroomCurricula,
    listClassrooms,
    postCurriculumToClassroom,
    removeStudentFromClassroom,
    submitAssignment,
    unpostCurriculumFromClassroom,
} from "../api/curriculumApi";

export default function ClassroomsView({
    user,
    facultyCurricula = [],
    onOpenCourse,
    onJoinedRoom,
    darkMode,
}) {
    const [rooms, setRooms] = useState([]);
    const [selectedRoom, setSelectedRoom] = useState(null);
    const [roomTab, setRoomTab] = useState("plans");

    const [roomCurricula, setRoomCurricula] = useState([]);
    const [announcements, setAnnouncements] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [roster, setRoster] = useState([]);
    const [analytics, setAnalytics] = useState(null);

    const [name, setName] = useState("");
    const [subject, setSubject] = useState("");
    const [joinCode, setJoinCode] = useState("");
    const [selectedCurriculumId, setSelectedCurriculumId] = useState("");

    const [annTitle, setAnnTitle] = useState("");
    const [annContent, setAnnContent] = useState("");

    const [assignCourseId, setAssignCourseId] = useState("");
    const [assignCourseDetail, setAssignCourseDetail] = useState(null);
    const [assignUnitIdx, setAssignUnitIdx] = useState("0");
    const [generatingAssign, setGeneratingAssign] = useState(false);

    const [submittingId, setSubmittingId] = useState(null);
    const [subUrls, setSubUrls] = useState({});
    const [subNotes, setSubNotes] = useState({});
    const [submissionsByAssign, setSubmissionsByAssign] = useState({});

    const [copiedCode, setCopiedCode] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const isFaculty = user?.role === "faculty";

    const loadRooms = async () => {
        if (!user) return;
        try {
            const data = await listClassrooms();
            setRooms(data || []);
        } catch (err) {
            setError(err.message || "Failed to load classrooms.");
        }
    };

    useEffect(() => {
        loadRooms();
    }, [user]);

    const loadRoomData = async (room) => {
        try {
            const [curList, annList, assignList, rosterList] = await Promise.all([
                listClassroomCurricula(room.id),
                listAnnouncements(room.id),
                listClassroomAssignments(room.id),
                getClassroomRoster(room.id),
            ]);
            setRoomCurricula(curList || []);
            setAnnouncements(annList || []);
            setAssignments(assignList || []);
            setRoster(rosterList || []);

            if (isFaculty) {
                const stats = await getClassroomAnalytics(room.id);
                setAnalytics(stats);
            } else {
                setAnalytics(null);
            }
        } catch (err) {
            setError(err.message || "Failed to load classroom details.");
        }
    };

    const handleSelectRoom = async (room) => {
        setSelectedRoom(room);
        setRoomTab("plans");
        setError("");
        setMessage("");
        setAssignCourseId("");
        setAssignCourseDetail(null);
        setSubmissionsByAssign({});
        await loadRoomData(room);
    };

    const handleCreateRoom = async (e) => {
        e.preventDefault();
        setError("");
        setMessage("");
        setLoading(true);
        try {
            const created = await createClassroom({ name, subject });
            setName("");
            setSubject("");
            setMessage(`Classroom "${created.name}" created! Share code: ${created.join_code}`);
            await loadRooms();
            handleSelectRoom(created);
        } catch (err) {
            setError(err.message || "Failed to create classroom.");
        } finally {
            setLoading(false);
        }
    };

    const handleJoinRoom = async (e) => {
        e.preventDefault();
        setError("");
        setMessage("");
        setLoading(true);
        try {
            const joined = await joinClassroom(joinCode);
            setJoinCode("");
            setMessage(`Joined "${joined.name}" by ${joined.teacher_name}!`);
            await loadRooms();
            handleSelectRoom(joined);
            onJoinedRoom?.();
        } catch (err) {
            setError(err.message || "Invalid join code.");
        } finally {
            setLoading(false);
        }
    };

    const handlePostCurriculum = async (e) => {
        e.preventDefault();
        if (!selectedRoom || !selectedCurriculumId) return;
        setError("");
        setMessage("");
        try {
            await postCurriculumToClassroom(selectedRoom.id, Number(selectedCurriculumId));
            setMessage("Curriculum posted to classroom! Enrolled students can now see it.");
            setSelectedCurriculumId("");
            await loadRooms();
            await loadRoomData(selectedRoom);
        } catch (err) {
            setError(err.message || "Failed to post curriculum.");
        }
    };

    const handleUnpostCurriculum = async (curriculumId) => {
        if (!selectedRoom) return;
        setError("");
        try {
            await unpostCurriculumFromClassroom(selectedRoom.id, curriculumId);
            setMessage("Curriculum removed from this classroom.");
            await loadRooms();
            await loadRoomData(selectedRoom);
        } catch (err) {
            setError(err.message || "Failed to remove curriculum.");
        }
    };

    const handlePostAnnouncement = async (e) => {
        e.preventDefault();
        if (!selectedRoom) return;
        setError("");
        setMessage("");
        try {
            await createAnnouncement(selectedRoom.id, { title: annTitle, content: annContent });
            setAnnTitle("");
            setAnnContent("");
            setMessage("Announcement posted to classroom.");
            await loadRoomData(selectedRoom);
        } catch (err) {
            setError(err.message || "Failed to post announcement.");
        }
    };

    const handleRemoveStudent = async (studentId) => {
        if (!selectedRoom) return;
        setError("");
        try {
            await removeStudentFromClassroom(selectedRoom.id, studentId);
            setMessage("Student removed from classroom.");
            await loadRooms();
            await loadRoomData(selectedRoom);
        } catch (err) {
            setError(err.message || "Failed to remove student.");
        }
    };

    const handleSelectAssignCourse = async (courseId) => {
        setAssignCourseId(courseId);
        setAssignUnitIdx("0");
        if (!courseId) {
            setAssignCourseDetail(null);
            return;
        }
        try {
            const full = await getCurriculum(Number(courseId));
            setAssignCourseDetail(full);
        } catch (err) {
            setError(err.message || "Failed to load course units.");
        }
    };

    const handleGenerateAssignment = async (e) => {
        e.preventDefault();
        if (!selectedRoom || !assignCourseDetail) return;
        const unit = assignCourseDetail.units?.[Number(assignUnitIdx)];
        if (!unit) return;
        setGeneratingAssign(true);
        setError("");
        setMessage("");
        try {
            await generateUnitAssignment({
                classroom_id: selectedRoom.id,
                curriculum_id: assignCourseDetail.id,
                unit_number: unit.unit_number || Number(assignUnitIdx) + 1,
                unit_title: unit.title,
                topics: unit.topics || [],
                difficulty_level: assignCourseDetail.overview?.difficulty_level || "Intermediate",
            });
            setMessage(`AI Assignment generated for Unit ${unit.unit_number || Number(assignUnitIdx) + 1}!`);
            await loadRoomData(selectedRoom);
        } catch (err) {
            setError(err.message || "Failed to generate assignment.");
        } finally {
            setGeneratingAssign(false);
        }
    };

    const handleStudentSubmit = async (e, assignmentId) => {
        e.preventDefault();
        const url = (subUrls[assignmentId] || "").trim();
        if (!url) return;
        setSubmittingId(assignmentId);
        setError("");
        setMessage("");
        try {
            await submitAssignment(assignmentId, {
                submission_url: url,
                notes: subNotes[assignmentId] || "",
            });
            setMessage("Assignment submitted successfully!");
            setSubUrls((prev) => ({ ...prev, [assignmentId]: "" }));
            setSubNotes((prev) => ({ ...prev, [assignmentId]: "" }));
            await loadRoomData(selectedRoom);
        } catch (err) {
            setError(err.message || "Failed to submit assignment.");
        } finally {
            setSubmittingId(null);
        }
    };

    const handleToggleSubmissions = async (assignmentId) => {
        if (submissionsByAssign[assignmentId]) {
            setSubmissionsByAssign((prev) => {
                const copy = { ...prev };
                delete copy[assignmentId];
                return copy;
            });
            return;
        }
        try {
            const subs = await listAssignmentSubmissions(assignmentId);
            setSubmissionsByAssign((prev) => ({ ...prev, [assignmentId]: subs || [] }));
        } catch (err) {
            setError(err.message || "Failed to load submissions.");
        }
    };

    const handleCopy = (code) => {
        navigator.clipboard.writeText(code);
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(""), 1800);
    };

    const cardClass = darkMode
        ? "rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-sm"
        : "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

    const subCardClass = darkMode
        ? "rounded-xl border border-slate-700 bg-slate-900/50 p-4"
        : "rounded-xl border border-slate-200 bg-slate-50 p-4";

    const inputClass = `w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none ${darkMode ? "border-slate-600 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-900"
        }`;

    if (!user) {
        return (
            <div className={`${cardClass} py-12 text-center`}>
                <Users className="mx-auto h-10 w-10 text-indigo-500" />
                <h3 className="mt-3 text-lg font-bold">Sign in to use Classrooms</h3>
                <p className="mt-1 text-sm text-slate-400">
                    Faculty can create classrooms and share curricula. Students can join with a 6-character code.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-500">
                    {error}
                </div>
            )}
            {message && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-500">
                    {message}
                </div>
            )}

            <div className={cardClass}>
                {isFaculty ? (
                    <form onSubmit={handleCreateRoom} className="space-y-4">
                        <div className="flex items-center gap-2">
                            <PlusCircle className="h-5 w-5 text-indigo-500" />
                            <h3 className="text-lg font-bold">Create a New Classroom</h3>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <input
                                type="text"
                                required
                                placeholder="Classroom Name (e.g. CSE 3rd Year - Sec A)"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className={inputClass}
                            />
                            <input
                                type="text"
                                required
                                placeholder="Subject (e.g. Computer Networks)"
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                className={inputClass}
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {loading ? "Creating..." : "Create Classroom"}
                            </button>
                        </div>
                    </form>
                ) : (
                    <form onSubmit={handleJoinRoom} className="space-y-4">
                        <div className="flex items-center gap-2">
                            <KeyRound className="h-5 w-5 text-indigo-500" />
                            <h3 className="text-lg font-bold">Join a Faculty Classroom</h3>
                        </div>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input
                                type="text"
                                required
                                placeholder="Enter 6-character Join Code (e.g. A7K9P2)"
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                                className={`${inputClass} uppercase tracking-widest`}
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="shrink-0 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {loading ? "Joining..." : "Join Classroom"}
                            </button>
                        </div>
                    </form>
                )}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="space-y-3 lg:col-span-1">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {isFaculty ? "Your Classrooms" : "Joined Classrooms"} ({rooms.length})
                    </h4>
                    {rooms.length === 0 ? (
                        <div className={`${cardClass} text-sm text-slate-400`}>
                            {isFaculty
                                ? "No classrooms yet. Create one above to get a join code."
                                : "You haven't joined any classrooms yet. Ask your faculty for a join code."}
                        </div>
                    ) : (
                        rooms.map((room) => (
                            <div
                                key={room.id}
                                onClick={() => handleSelectRoom(room)}
                                className={`cursor-pointer rounded-2xl border p-4 transition ${selectedRoom?.id === room.id
                                        ? "border-indigo-500 bg-indigo-500/10"
                                        : darkMode
                                            ? "border-slate-700 bg-slate-800 hover:border-slate-600"
                                            : "border-slate-200 bg-white hover:border-indigo-300"
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h5 className="font-bold">{room.name}</h5>
                                        <p className="text-xs text-slate-400">{room.subject}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleCopy(room.join_code);
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2.5 py-1 text-xs font-bold text-indigo-500 hover:bg-indigo-500/25"
                                        title="Copy Join Code"
                                    >
                                        {copiedCode === room.join_code ? (
                                            <Check className="h-3.5 w-3.5" />
                                        ) : (
                                            <Copy className="h-3.5 w-3.5" />
                                        )}
                                        {room.join_code}
                                    </button>
                                </div>
                                <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
                                    <span>{room.student_count} Students</span>
                                    <span>{room.curricula_count} Syllabi</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="lg:col-span-2">
                    {selectedRoom ? (
                        <div className={`${cardClass} space-y-5`}>
                            <div className="border-b border-slate-500/20 pb-4">
                                <h3 className="text-xl font-bold">{selectedRoom.name}</h3>
                                <p className="text-xs text-slate-400">
                                    {selectedRoom.subject} • Faculty: {selectedRoom.teacher_name} • Code:{" "}
                                    <span className="font-bold text-indigo-500">{selectedRoom.join_code}</span>
                                </p>

                                <div className="mt-4 flex flex-wrap gap-2">
                                    {[
                                        { id: "plans", label: `Study Plans (${roomCurricula.length})`, icon: BookOpen },
                                        { id: "announcements", label: `Announcements (${announcements.length})`, icon: Bell },
                                        { id: "assignments", label: `Assignments (${assignments.length})`, icon: ClipboardList },
                                        { id: "roster", label: `Roster (${roster.length})`, icon: Users },
                                        ...(isFaculty ? [{ id: "analytics", label: "Class Analytics", icon: BarChart3 }] : []),
                                    ].map((tab) => {
                                        const Icon = tab.icon;
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setRoomTab(tab.id)}
                                                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${roomTab === tab.id
                                                        ? "bg-indigo-600 text-white"
                                                        : darkMode
                                                            ? "bg-slate-700/60 text-slate-300 hover:bg-slate-700"
                                                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                                    }`}
                                            >
                                                <Icon className="h-3.5 w-3.5" />
                                                {tab.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {roomTab === "plans" && (
                                <div className="space-y-4">
                                    {isFaculty && (
                                        <form onSubmit={handlePostCurriculum} className="flex flex-col gap-2 sm:flex-row">
                                            <select
                                                value={selectedCurriculumId}
                                                onChange={(e) => setSelectedCurriculumId(e.target.value)}
                                                className={inputClass}
                                                required
                                            >
                                                <option value="">Select a saved curriculum to post...</option>
                                                {facultyCurricula.map((c) => (
                                                    <option key={c.id} value={c.id}>
                                                        {c.course_title} ({c.duration_weeks} wks)
                                                    </option>
                                                ))}
                                            </select>
                                            <button
                                                type="submit"
                                                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                                            >
                                                <Send className="h-4 w-4" />
                                                Post to Class
                                            </button>
                                        </form>
                                    )}

                                    {roomCurricula.length === 0 ? (
                                        <p className="text-sm text-slate-400">No curricula posted in this classroom yet.</p>
                                    ) : (
                                        roomCurricula.map((item) => (
                                            <div
                                                key={item.id}
                                                className={`${subCardClass} flex flex-wrap items-center justify-between gap-3`}
                                            >
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <BookOpen className="h-4 w-4 text-indigo-500" />
                                                        <span className="font-semibold">{item.course_title}</span>
                                                    </div>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {item.difficulty_level} • {item.duration_weeks} Weeks • {item.target_audience}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenCourse(item.id)}
                                                        className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                                                    >
                                                        Open Study Plan →
                                                    </button>
                                                    {isFaculty && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleUnpostCurriculum(item.id)}
                                                            title="Unpost from classroom"
                                                            className="rounded-xl border border-rose-500/30 p-2 text-rose-500 hover:bg-rose-500/10"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {roomTab === "announcements" && (
                                <div className="space-y-4">
                                    {isFaculty && (
                                        <form onSubmit={handlePostAnnouncement} className={`${subCardClass} space-y-3`}>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Announcement Title (e.g. Mid-Sem Exam Date)"
                                                value={annTitle}
                                                onChange={(e) => setAnnTitle(e.target.value)}
                                                className={inputClass}
                                            />
                                            <textarea
                                                rows={3}
                                                required
                                                placeholder="Write notice, deadlines, or reference links..."
                                                value={annContent}
                                                onChange={(e) => setAnnContent(e.target.value)}
                                                className={inputClass}
                                            />
                                            <button
                                                type="submit"
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                                            >
                                                <Bell className="h-4 w-4" />
                                                Post Announcement
                                            </button>
                                        </form>
                                    )}

                                    {announcements.length === 0 ? (
                                        <p className="text-sm text-slate-400">No announcements yet.</p>
                                    ) : (
                                        announcements.map((a) => (
                                            <div key={a.id} className={subCardClass}>
                                                <div className="flex items-center justify-between gap-2">
                                                    <h4 className="font-bold">{a.title}</h4>
                                                    <span className="text-[11px] text-slate-400">
                                                        {new Date(a.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                <p className="mt-1.5 whitespace-pre-line text-sm text-slate-400">{a.content}</p>
                                                <p className="mt-2 text-[11px] font-medium text-indigo-500">
                                                    Posted by {a.teacher_name}
                                                </p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {roomTab === "assignments" && (
                                <div className="space-y-4">
                                    {isFaculty && (
                                        <form onSubmit={handleGenerateAssignment} className={`${subCardClass} space-y-3`}>
                                            <div className="flex items-center gap-2 text-sm font-bold">
                                                <Sparkles className="h-4 w-4 text-violet-500" />
                                                AI Lab / Assignment Generator
                                            </div>
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                <select
                                                    value={assignCourseId}
                                                    onChange={(e) => handleSelectAssignCourse(e.target.value)}
                                                    className={inputClass}
                                                    required
                                                >
                                                    <option value="">1. Select a posted syllabus...</option>
                                                    {roomCurricula.map((c) => (
                                                        <option key={c.id} value={c.id}>
                                                            {c.course_title}
                                                        </option>
                                                    ))}
                                                </select>

                                                <select
                                                    value={assignUnitIdx}
                                                    onChange={(e) => setAssignUnitIdx(e.target.value)}
                                                    className={inputClass}
                                                    disabled={!assignCourseDetail}
                                                >
                                                    {(assignCourseDetail?.units || []).map((u, idx) => (
                                                        <option key={idx} value={idx}>
                                                            Unit {u.unit_number || idx + 1}: {u.title}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <button
                                                type="submit"
                                                disabled={generatingAssign || !assignCourseDetail}
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                                            >
                                                {generatingAssign ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Sparkles className="h-4 w-4" />
                                                )}
                                                {generatingAssign ? "Generating Assignment..." : "Generate & Post Assignment"}
                                            </button>
                                        </form>
                                    )}

                                    {assignments.length === 0 ? (
                                        <p className="text-sm text-slate-400">No assignments posted yet.</p>
                                    ) : (
                                        assignments.map((a) => (
                                            <div key={a.id} className={`${subCardClass} space-y-3`}>
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div>
                                                        <span className="text-[11px] font-bold uppercase text-indigo-500">
                                                            Unit {a.unit_number} Assignment
                                                        </span>
                                                        <h4 className="text-base font-bold">{a.title}</h4>
                                                    </div>
                                                    {isFaculty && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleSubmissions(a.id)}
                                                            className="rounded-xl bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-500 hover:bg-indigo-500/25"
                                                        >
                                                            {submissionsByAssign[a.id]
                                                                ? "Hide Submissions"
                                                                : `View Submissions (${a.submission_count})`}
                                                        </button>
                                                    )}
                                                </div>

                                                <p className="text-sm text-slate-400">{a.problem_statement}</p>

                                                {a.guidelines?.length > 0 && (
                                                    <div>
                                                        <h5 className="text-xs font-bold uppercase text-slate-400">Guidelines</h5>
                                                        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-400">
                                                            {a.guidelines.map((g, idx) => (
                                                                <li key={idx}>{g}</li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}

                                                {a.rubric?.length > 0 && (
                                                    <div>
                                                        <h5 className="text-xs font-bold uppercase text-slate-400">Grading Rubric</h5>
                                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                                            {a.rubric.map((r, idx) => (
                                                                <span
                                                                    key={idx}
                                                                    className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-500"
                                                                >
                                                                    {r}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {!isFaculty && (
                                                    <form
                                                        onSubmit={(e) => handleStudentSubmit(e, a.id)}
                                                        className="flex flex-col gap-2 border-t border-slate-500/15 pt-3 sm:flex-row"
                                                    >
                                                        <input
                                                            type="url"
                                                            required
                                                            placeholder="Paste GitHub / Google Drive link..."
                                                            value={subUrls[a.id] || ""}
                                                            onChange={(e) =>
                                                                setSubUrls((prev) => ({ ...prev, [a.id]: e.target.value }))
                                                            }
                                                            className={inputClass}
                                                        />
                                                        <input
                                                            type="text"
                                                            placeholder="Optional notes"
                                                            value={subNotes[a.id] || ""}
                                                            onChange={(e) =>
                                                                setSubNotes((prev) => ({ ...prev, [a.id]: e.target.value }))
                                                            }
                                                            className={inputClass}
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={submittingId === a.id}
                                                            className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                                        >
                                                            {submittingId === a.id ? "Submitting..." : "Submit Link"}
                                                        </button>
                                                    </form>
                                                )}

                                                {isFaculty && submissionsByAssign[a.id] && (
                                                    <div className="space-y-2 border-t border-slate-500/15 pt-3">
                                                        {submissionsByAssign[a.id].length === 0 ? (
                                                            <p className="text-xs text-slate-400">No student submissions yet.</p>
                                                        ) : (
                                                            submissionsByAssign[a.id].map((s) => (
                                                                <div
                                                                    key={s.id}
                                                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-500/20 p-2.5 text-xs"
                                                                >
                                                                    <div>
                                                                        <span className="font-bold">{s.student_name}</span>
                                                                        {s.notes && <span className="ml-2 text-slate-400">({s.notes})</span>}
                                                                    </div>
                                                                    <a
                                                                        href={s.submission_url}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="inline-flex items-center gap-1 font-semibold text-indigo-500 hover:underline"
                                                                    >
                                                                        Open Submission
                                                                        <ExternalLink className="h-3.5 w-3.5" />
                                                                    </a>
                                                                </div>
                                                            ))
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {roomTab === "roster" && (
                                <div className="space-y-3">
                                    {roster.length === 0 ? (
                                        <p className="text-sm text-slate-400">No students enrolled yet.</p>
                                    ) : (
                                        roster.map((st) => (
                                            <div
                                                key={st.student_id}
                                                className={`${subCardClass} flex items-center justify-between gap-3`}
                                            >
                                                <div>
                                                    <p className="font-semibold">{st.name}</p>
                                                    <p className="text-xs text-slate-400">
                                                        {st.email} • Joined {new Date(st.joined_at).toLocaleDateString()}
                                                    </p>
                                                </div>
                                                {isFaculty && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveStudent(st.student_id)}
                                                        className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-2.5 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
                                                    >
                                                        <UserMinus className="h-3.5 w-3.5" />
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {roomTab === "analytics" && isFaculty && (
                                <div className="space-y-6">
                                    <div className={subCardClass}>
                                        <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                                            Average Class Quiz Score (%) by Week
                                        </h4>
                                        {analytics?.week_averages?.length > 0 ? (
                                            <div className="h-56">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart data={analytics.week_averages}>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                                                        <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} />
                                                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                                                        <Tooltip />
                                                        <Bar dataKey="avg_score" fill="#10b981" radius={[6, 6, 0, 0]} />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>
                                        ) : (
                                            <p className="text-xs text-slate-400">
                                                Quiz averages will appear once students submit weekly AI quizzes.
                                            </p>
                                        )}
                                    </div>

                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead>
                                                <tr className="border-b border-slate-500/20 text-slate-400">
                                                    <th className="py-2 pr-3">Student</th>
                                                    <th className="py-2 pr-3">Weeks Done</th>
                                                    <th className="py-2 pr-3">Completion</th>
                                                    <th className="py-2">Avg Quiz Score</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(analytics?.students || []).map((st) => (
                                                    <tr key={st.student_id} className="border-b border-slate-500/10">
                                                        <td className="py-2.5 pr-3 font-semibold">
                                                            {st.student_name}
                                                            <div className="text-[11px] font-normal text-slate-400">
                                                                {st.student_email}
                                                            </div>
                                                        </td>
                                                        <td className="py-2.5 pr-3">
                                                            {st.completed_weeks} / {st.total_weeks}
                                                        </td>
                                                        <td className="py-2.5 pr-3">
                                                            <div className="flex items-center gap-2">
                                                                <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-500/20">
                                                                    <div
                                                                        className="h-full bg-indigo-500"
                                                                        style={{ width: `${Math.min(st.completion_pct, 100)}%` }}
                                                                    />
                                                                </div>
                                                                <span>{st.completion_pct}%</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-2.5 font-bold text-emerald-500">
                                                            {st.avg_quiz_pct !== null ? `${st.avg_quiz_pct}%` : "—"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className={`${cardClass} flex h-full items-center justify-center py-12 text-sm text-slate-400`}>
                            Select a classroom on the left to manage study plans, announcements, assignments, and analytics.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}