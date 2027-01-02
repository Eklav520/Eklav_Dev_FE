import React, { useState, useEffect, useRef } from "react";
import { Modal } from "react-bootstrap";
import { useAuthContext } from "@/context/useAuthContext";
import AdminQuizUpload from "./QuizComponents/AdminQuizUpload";
import AdminCreateProblem from "./CodeChallenegeComponents/CreateCodeChallenge";
import InterviewQuestions from "./InterviewQuestions/InterviewQuestions";
import HRInterviewQuestions from "./HRRoundQuestions/HRInterviewQuestions";
import EnglishRoundConfig from "../../../eklavadmin/final-assessment/components/EnglishRoundComponents/EnglishRoundConfig";
import QuestionListModal from "./QuestionListModal";
import { CopyExamLinkButton, ExamShareBox } from "./ExamShareLink";
import { examShareLink } from "@/utils/examLink";
import {
    FaSave,
    FaSpinner,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaCalendarAlt,
    FaList,
    FaCode,
    FaComments,
    FaUserTie,
    FaLanguage,
    FaTrash,
    FaEnvelope,
    FaInfoCircle,
    FaExclamationTriangle,
    FaUpload,
    FaTimes,
    FaCheck,
    FaLock,
    FaEye,
    FaListUl,
    FaClipboardList,
    FaChevronDown,
    FaSearch,
    FaPlus,
    FaUsers,
    FaBullseye,
    FaLayerGroup,
    FaArrowUp,
    FaArrowDown,
    FaChevronRight,
} from "react-icons/fa";
/* Exam switcher: lists existing exams with a short summary, "Create new exam" sits apart at the bottom */
const ExamPicker = ({ exams, value, onChange }: { exams: any[]; value: string; onChange: (id: string) => void }) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const ref = useRef<HTMLDivElement>(null);
    const current = exams.find((e) => e._id === value);

    useEffect(() => {
        if (!open) return;
        const onPointer = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("mousedown", onPointer); document.removeEventListener("keydown", onKey); };
    }, [open]);

    const pick = (id: string) => { onChange(id); setOpen(false); setQuery(""); };
    const q = query.trim().toLowerCase();
    // Only drafts can be picked for editing — a published exam is live for students
    const drafts = exams.filter((e) => !e.published);
    const visible = drafts.filter((e) => !q || (e.title || "").toLowerCase().includes(q));
    const meta = (e: any) => {
        const n = (e.rounds || []).length;
        const who = Array.isArray(e.branch) && e.branch.length ? e.branch.join(", ") : "All branches";
        return `${e.published ? "Published" : "Draft"} · ${n} round${n === 1 ? "" : "s"} · ${who}`;
    };

    return (
        <div className="afc-picker" ref={ref}>
            <button type="button" className={`afc-picker-trigger${open ? " is-open" : ""}`} onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open}>
                <span className={`afc-picker-icon${current ? "" : " is-new"}`}>{current ? <FaClipboardList /> : <FaPlus />}</span>
                <span className="afc-picker-text">
                    <small>{current ? "Editing exam" : "New exam · unsaved"}</small>
                    <strong>{current ? current.title : "Untitled exam"}</strong>
                </span>
                <FaChevronDown className="afc-picker-caret" />
            </button>
            {open && (
                <div className="afc-picker-menu">
                    <div className="afc-picker-head">
                        <span>Draft exams</span>
                        <span className="aui-badge aui-badge-muted">{drafts.length}</span>
                    </div>
                    {drafts.length > 5 && (
                        <div className="afc-picker-search">
                            <FaSearch />
                            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search exams…" />
                        </div>
                    )}
                    <ul role="listbox" aria-label="Exams">
                        {visible.length === 0 ? (
                            <li className="afc-picker-empty">
                                {drafts.length
                                    ? "No draft exams match"
                                    : exams.length
                                        ? "No drafts — published exams are live and can't be edited here. Create a new exam below."
                                        : "No exams yet — create your first one below"}
                            </li>
                        ) : visible.map((e) => (
                            <li key={e._id} role="option" aria-selected={e._id === value}>
                                <button type="button" className={e._id === value ? "is-active" : ""} onClick={() => pick(e._id)}>
                                    <span className="aui-stack">
                                        <strong>{e.title}</strong>
                                        <small>{meta(e)}</small>
                                    </span>
                                    {e._id === value && <FaCheckCircle />}
                                </button>
                            </li>
                        ))}
                    </ul>
                    <button type="button" className="afc-picker-new" onClick={() => pick("")}>
                        <FaPlus size={10} /> Create new exam
                    </button>
                </div>
            )}
        </div>
    );
};

type RoundType = "mcq" | "coding" | "tr" | "hr" | "english";

// How the exam runs. "single" and "separate" are both saved as format "separate";
// "combined" runs the enabled rounds as Part A, B, C… back to back in one window.
type ExamFormat = "single" | "separate" | "combined";

const FORMATS: { value: ExamFormat; icon: any; title: string; text: string; example: string }[] = [
    { value: "single",   icon: FaBullseye,  title: "One round only",       text: "A single test of one type",                                  example: "e.g. only a Coding challenge" },
    { value: "separate", icon: FaCalendarAlt, title: "Separate rounds",    text: "Each round on its own date & time",                          example: "e.g. MCQ on Monday, HR on Friday" },
    { value: "combined", icon: FaLayerGroup, title: "One sitting · Parts", text: "Rounds become Part A, B, C — taken back to back in one go", example: "e.g. A: MCQ → B: Coding → C: English" },
];

const PART_LETTERS = "ABCDE";

interface RoundConfig {
    roundType: RoundType;
    enabled: boolean;
    pickCount: number;
    timeSeconds: number;
    startDateTime: string;
    endDateTime: string;
    passPercentage: number;
}

interface Props {
    examId?: string;
    setExamId?: (id: string) => void;
    onSave?: (exam: any) => void;
}

const roundIcons = {
    mcq:     { icon: FaList,     label: "MCQ Quiz",        color: "#ff7a00", description: "Multiple choice questions" },
    coding:  { icon: FaCode,     label: "Code Challenge",  color: "#28a745", description: "Programming problems" },
    tr:      { icon: FaComments, label: "Technical Round", color: "#17a2b8", description: "Technical interview" },
    hr:      { icon: FaUserTie,  label: "HR Round",        color: "#fd7e14", description: "HR interview" },
    english: { icon: FaLanguage, label: "English Exam",    color: "#a855f7", description: "English communication assessment" },
};

export default function AssessmentConfig({ examId, setExamId, onSave }: Props) {
    const { user } = useAuthContext();

    const [rounds, setRounds] = useState<RoundConfig[]>([
        { roundType: "mcq",     enabled: false, pickCount: 10, timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
        { roundType: "coding",  enabled: false, pickCount: 1,  timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
        { roundType: "tr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
        { roundType: "hr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
        { roundType: "english", enabled: false, pickCount: 50, timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
    ]);

    const [examList, setExamList] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [branch, setBranch] = useState<string[]>([]);
    const [joiningYear, setJoiningYear] = useState<string[]>([]);
    const [isFree, setIsFree] = useState(false);
    const [savingAccess, setSavingAccess] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [uploadRound, setUploadRound] = useState<RoundType | null>(null);
    const [questionCounts, setQuestionCounts] = useState<Record<string, number>>({});
    // Interview rounds: 'uploaded' questions or 'resume' (Technical only) — a resume-based round needs no questions
    const [questionSources, setQuestionSources] = useState<Record<string, string>>({});
    const fromResume = (t: string) => questionSources[t] === 'resume';
    // Rounds a student has actually started/completed — used instead of the
    // scheduled start time to decide whether editing should be locked, so a
    // round doesn't lock the instant its start time passes with nobody
    // having attempted it yet.
    const [startedRoundTypes, setStartedRoundTypes] = useState<Set<string>>(new Set());
    const [viewRound, setViewRound] = useState<{ type: 'mcq'|'tr'|'hr'; label: string } | null>(null);
    const [savedRoundTypes, setSavedRoundTypes] = useState<Set<string>>(new Set());
    // Readiness checklist from the server: blockers (error) stop publishing, warnings don't
    type Issue = { level: 'error' | 'warning'; message: string };
    const [readiness, setReadiness] = useState<{
        ready: boolean; errors: number; warnings: number; published: boolean;
        examIssues: Issue[]; rounds: { roundType: RoundType; label: string; bank: number; pickCount: number; issues: Issue[] }[];
    } | null>(null);
    const [publishing, setPublishing] = useState(false);
    // Setup stepper: 1 Details · 2 Rounds · 3 Schedule · 4 Questions · 5 Publish
    const [step, setStep] = useState(1);
    const [savingRound, setSavingRound] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [format, setFormat] = useState<ExamFormat>("separate");
    // Combined exams: one window shared by every part
    const [sharedStart, setSharedStart] = useState("");
    const [sharedEnd, setSharedEnd] = useState("");

    const currentYear = new Date().getFullYear();
    const DEFAULT_YEARS = Array.from({ length: 8 }, (_, i) => String(currentYear - i));
    const DEFAULT_BRANCHES = ['CSE', 'ECE', 'EEE', 'IT', 'Mechanical', 'Civil', 'Chemical', 'Aerospace', 'Biomedical'];

    // Branches / joining years found in this institute's uploaded student data (e.g. AI&DS, CSE-A).
    // Exams match a student's branch by exact text, so these are the values that actually reach students.
    const [dataBranches, setDataBranches] = useState<string[]>([]);
    const [dataYears, setDataYears] = useState<string[]>([]);
    useEffect(() => {
        if (!user?.token) return;
        let alive = true;
        fetch(`${import.meta.env.VITE_API_BASE_URL}/api/institute/student-filters`, { headers: { Authorization: `Bearer ${user.token}` } })
            .then(r => (r.ok ? r.json() : null))
            .then(d => {
                if (!alive || !d) return;
                setDataBranches(Array.isArray(d.branches) ? d.branches.map(String) : []);
                setDataYears(Array.isArray(d.years) ? d.years.map(String).filter((y: string) => /^\d{4}$/.test(y)) : []);
            })
            .catch(() => { /* keep the default lists */ });
        return () => { alive = false };
    }, [user?.token]);

    // Student-data values first, then the standard ones not already there (case-insensitive),
    // plus anything a saved exam already targets so it stays visible and removable.
    const mergeOptions = (primary: string[], fallback: string[], selected: string[]) => {
        const seen = new Set<string>();
        const out: string[] = [];
        [...primary, ...fallback, ...selected].forEach(v => {
            const t = String(v ?? '').trim();
            if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); }
        });
        return out;
    };
    const BRANCHES = mergeOptions(dataBranches, DEFAULT_BRANCHES, branch);
    const JOINING_YEARS = mergeOptions(dataYears, DEFAULT_YEARS, joiningYear).sort((a, b) => b.localeCompare(a));

    // Notify modal state
    const [notifyExam, setNotifyExam]       = useState<any | null>(null)
    const [notifySubject, setNotifySubject] = useState('')
    const [notifyMsg, setNotifyMsg]         = useState('')
    const [notifySending, setNotifySending] = useState(false)
    const [notifyResult, setNotifyResult]   = useState<{ sent: number; failed: { email: string; error: string }[] } | null>(null)
    const [notifyError, setNotifyError]     = useState('')

    /* ================= FETCH EXAMS ================= */
    useEffect(() => {
        const fetchExams = async () => {
            try {
                const res = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exams`,
                    {
                        headers: { Authorization: `Bearer ${user?.token}` },
                    }
                );

                const data = await res.json();
                setExamList(data.exams || []);
            } catch (err) {
                console.error("Failed to fetch exams", err);
            }
        };

        fetchExams();
    }, []);

    /* ================= HANDLE EXAM SELECTION CHANGE ================= */
    const handleExamChange = (selectedExamId: string) => {
        setExamId?.(selectedExamId);

        // Clear fields when "Create New Exam" is selected
        if (!selectedExamId) {
            setTitle("");
            setDescription("");
            setBranch([]);
            setJoiningYear([]);
            setIsFree(false);
            setSavedRoundTypes(new Set());
            setStep(1);
            setFormat("separate");
            setSharedStart("");
            setSharedEnd("");
            // Reset rounds to default state
            setRounds([
                { roundType: "mcq",     enabled: false, pickCount: 10, timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                { roundType: "coding",  enabled: false, pickCount: 1,  timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
                { roundType: "tr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                { roundType: "hr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                { roundType: "english", enabled: false, pickCount: 50, timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
            ]);
        }
    };

    /* ================= FETCH EXAM DETAILS WHEN EXAM IS SELECTED ================= */
    useEffect(() => {
        if (!examId) return;

        const fetchExamDetails = async () => {
            try {
                const res = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}`,
                    {
                        headers: { Authorization: `Bearer ${user?.token}` },
                    }
                );

                const data = await res.json();
                const toLocal = (utc: string) => {
                    const d = new Date(utc);
                    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
                        .toISOString()
                        .slice(0, 16);
                };

                if (data.success) {
                    const exam = data.exam;
                    setTitle(exam.title);
                    onSave?.(exam); // lets the page header show the selected exam's name
                    setDescription(exam.description || "");
                    setBranch(Array.isArray(exam.branch) ? exam.branch : (exam.branch ? [exam.branch] : []));
                    setJoiningYear(Array.isArray(exam.joiningYear) ? exam.joiningYear : (exam.joiningYear ? [exam.joiningYear] : []));
                    setIsFree(!!exam.isFree);

                    // Always start from clean defaults — never carry over previous exam's state
                    const freshDefaults: RoundConfig[] = [
                        { roundType: "mcq",     enabled: false, pickCount: 10, timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "coding",  enabled: false, pickCount: 1,  timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "tr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "hr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "english", enabled: false, pickCount: 50, timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
                    ];

                    // The exam's own rounds come first, in their saved order (that is the
                    // Part A, B, C order of a combined exam), then the rounds it doesn't use
                    const saved: RoundConfig[] = exam.rounds
                        .filter((r: any) => freshDefaults.some((d) => d.roundType === r.roundType))
                        .map((existing: any) => ({
                            ...freshDefaults.find((d) => d.roundType === existing.roundType)!,
                            enabled: true,
                            pickCount: existing.pickCount,
                            timeSeconds: existing.timeSeconds,
                            startDateTime: toLocal(existing.startDateTime),
                            endDateTime: toLocal(existing.endDateTime),
                            passPercentage: existing.passPercentage || 40,
                        }));
                    const unused = freshDefaults.filter((d) => !saved.some((r) => r.roundType === d.roundType));

                    setRounds([...saved, ...unused]);
                    setSavedRoundTypes(new Set(exam.rounds.map((r: any) => r.roundType)));
                    const loadedFormat: ExamFormat = exam.format === "combined" ? "combined" : saved.length === 1 ? "single" : "separate";
                    setFormat(loadedFormat);
                    setSharedStart(loadedFormat === "combined" ? saved[0]?.startDateTime || "" : "");
                    setSharedEnd(loadedFormat === "combined" ? saved[0]?.endDateTime || "" : "");
                    setStep(saved.length ? 4 : 2);
                }
            } catch (err) {
                console.error("Failed to fetch exam details", err);
            }
        };

        fetchExamDetails();
    }, [examId]);

    const fetchQuestionCounts = async () => {
        if (!examId) return;
        try {
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}/question-counts`,
                { headers: { Authorization: `Bearer ${user?.token}` } }
            );
            const data = await res.json();
            if (data.success) {
                setQuestionCounts(data.counts || {});
                setQuestionSources(data.sources || {});
            }
        } catch {}
        fetchReadiness();
    };

    const refreshExamList = async () => {
        try {
            const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exams`, { headers: { Authorization: `Bearer ${user?.token}` } });
            const data = await res.json();
            setExamList(data.exams || []);
        } catch {}
    };

    const fetchReadiness = async () => {
        if (!examId) { setReadiness(null); return; }
        try {
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}/readiness`,
                { headers: { Authorization: `Bearer ${user?.token}` } }
            );
            const data = await res.json();
            if (data.success) setReadiness(data);
        } catch {}
    };

    const saveAccess = async (free: boolean) => {
        if (!examId) { setIsFree(free); return; }
        setSavingAccess(true);
        try {
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}/access`,
                { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` }, body: JSON.stringify({ isFree: free }) }
            );
            const data = await res.json();
            if (data.success) {
                setIsFree(free);
                setExamList((list) => list.map((e) => (e._id === examId ? { ...e, isFree: free } : e)));
            }
            setMessage({ type: data.success ? 'success' : 'error', text: data.message || (data.success ? (free ? 'Exam is now Public — anyone can take it' : 'Exam is now Private — Final Assessment buyers only') : 'Could not update access') });
        } catch {
            setMessage({ type: 'error', text: 'Something went wrong. Please try again.' });
        } finally {
            setSavingAccess(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    const setPublished = async (published: boolean) => {
        if (!examId) return;
        setPublishing(true);
        try {
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}/publish`,
                { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` }, body: JSON.stringify({ published }) }
            );
            const data = await res.json();
            setMessage({ type: data.success ? 'success' : 'error', text: data.message || (data.success ? 'Done' : 'Could not update the exam') });
            if (data.success) {
                setExamList((list) => list.map((e) => (e._id === examId ? { ...e, published: data.published } : e)));
                const current = examList.find((e) => e._id === examId);
                if (current) onSave?.({ ...current, published: data.published });
            }
            fetchReadiness();
        } catch {
            setMessage({ type: 'error', text: 'Something went wrong. Please try again.' });
        } finally {
            setPublishing(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    const fetchRoundActivity = async () => {
        if (!examId) return;
        try {
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}/round-activity`,
                { headers: { Authorization: `Bearer ${user?.token}` } }
            );
            const data = await res.json();
            if (data.success) setStartedRoundTypes(new Set(data.startedRoundTypes || []));
        } catch {}
    };

    useEffect(() => { fetchQuestionCounts(); fetchRoundActivity(); }, [examId]);

    /* Step 2: pick / unpick a round. One round → a single test; two or more → one sitting (Part A, B…). */
    const pickRound = (index: number) => {
        if (startedRoundTypes.size > 0) {
            setMessage({ type: 'error', text: 'Students have already started this exam — its rounds can’t change now.' });
            return;
        }
        const turningOn = !rounds[index].enabled;
        let updated = rounds.map((r, i) => (i === index ? { ...r, enabled: turningOn } : r));
        if (turningOn) {
            // A newly picked round goes after the ones already picked (that's its Part letter order)
            const [added] = updated.splice(index, 1);
            const lastOn = updated.reduce((at, r, i) => (r.enabled ? i : at), -1);
            updated.splice(lastOn + 1, 0, added);
        }
        const picked = updated.filter((r) => r.enabled);
        if (picked.length >= 2 && format !== "combined") {
            // Becoming one sitting: the single round's dates seed the shared exam window
            const seed = rounds.find((r) => r.enabled && r.startDateTime && r.endDateTime);
            if (!sharedStart && seed) setSharedStart(seed.startDateTime);
            if (!sharedEnd && seed) setSharedEnd(seed.endDateTime);
            setFormat("combined");
        } else if (picked.length === 1 && format !== "single") {
            // Back to one round: it keeps the exam window as its own dates
            if (format === "combined" && sharedStart && sharedEnd) {
                updated = updated.map((r) => (r.enabled ? { ...r, startDateTime: sharedStart, endDateTime: sharedEnd } : r));
            }
            setFormat("single");
        }
        setRounds(updated);
    };

    /* Combined: move a part up or down (swaps with the neighbouring enabled round) */
    const moveRound = (index: number, dir: -1 | 1) => {
        const on = rounds.map((r, i) => (r.enabled ? i : -1)).filter((i) => i >= 0);
        const pos = on.indexOf(index);
        const other = on[pos + dir];
        if (other === undefined) return;
        const updated = [...rounds];
        [updated[index], updated[other]] = [updated[other], updated[index]];
        setRounds(updated);
    };

    /* Switch exam format */
    const changeFormat = (next: ExamFormat) => {
        if (next === format) return;
        if (startedRoundTypes.size > 0) {
            setMessage({ type: 'error', text: 'Students have already started this exam — its format can’t be changed now.' });
            return;
        }
        const on = rounds.filter((r) => r.enabled);
        if (next === "single" && on.length > 1) {
            setRounds(rounds.map((r) => ({ ...r, enabled: r.roundType === on[0].roundType })));
            setMessage({ type: 'success', text: `Kept ${roundIcons[on[0].roundType].label} only — switch on a different round to use that one instead.` });
        }
        if (next === "combined") {
            // Start the shared window from the first round's schedule when there is one
            if (!sharedStart && on[0]?.startDateTime) setSharedStart(on[0].startDateTime);
            if (!sharedEnd && on[0]?.endDateTime) setSharedEnd(on[0].endDateTime);
            // Enabled rounds first, so they read as Part A, B, C
            setRounds([...rounds.filter((r) => r.enabled), ...rounds.filter((r) => !r.enabled)]);
        }
        if (format === "combined" && next !== "combined") {
            // Parts shared one window; separate rounds each need their own
            setRounds((prev) => prev.map((r) => ({ ...r, startDateTime: "", endDateTime: "" })));
        }
        setFormat(next);
    };

    /* ================= UPDATE ROUND FIELD ================= */
    const updateRound = (index: number, field: keyof RoundConfig, value: any) => {
        const updated = [...rounds];
        updated[index] = { ...updated[index], [field]: value };
        setRounds(updated);
    };

    const roundLabel: Record<string, string> = { mcq: 'MCQ Quiz', coding: 'Code Challenge', tr: 'Technical Round', hr: 'HR Round', english: 'English Exam' }

    const openNotify = (exam: any) => {
        setNotifyExam(exam)
        setNotifySubject(`Upcoming Assessment: ${exam.title}`)

        const fmtDate = (dt: string) =>
            new Date(dt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

        const examRounds = exam.rounds || []
        let roundSection = ''
        if (exam.format === 'combined' && examRounds.length) {
            // One sitting: list the parts in order, then the single window
            const partLines = examRounds
                .map((r: any, i: number) => `  • Part ${PART_LETTERS[i]}: ${roundLabel[r.roundType] || r.roundType}`)
                .join('\n')
            roundSection = `\nThe exam is taken in one sitting, part by part:\n${partLines}\n\nOpen: ${fmtDate(examRounds[0].startDateTime)} → ${fmtDate(examRounds[0].endDateTime)}\n`
        } else if (examRounds.length) {
            const roundLines = examRounds
                .map((r: any) => `  • ${roundLabel[r.roundType] || r.roundType}: ${fmtDate(r.startDateTime)} → ${fmtDate(r.endDateTime)}`)
                .join('\n')
            roundSection = `\nScheduled Rounds:\n${roundLines}\n`
        }

        setNotifyMsg(
            `Dear {name},\n\nThis is a reminder that the assessment "${exam.title}" has been scheduled for you.${roundSection}\nOpen your exam here: ${examShareLink(exam._id)}\nSign in with your Eklav email and password, and complete your assessment before the deadline.\n\nIf you have any questions, feel free to reach out to your placement team.\n\nBest regards,\nEklav Training & Placement Cell`
        )
        setNotifyResult(null)
        setNotifyError('')
    }

    const handleNotifySend = async () => {
        if (!notifySubject.trim() || !notifyMsg.trim()) {
            setNotifyError('Subject and message are required.')
            return
        }
        setNotifySending(true)
        setNotifyError('')
        try {
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${notifyExam._id}/notify`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
                    body: JSON.stringify({ subject: notifySubject.trim(), message: notifyMsg.trim() }),
                }
            )
            const data = await res.json()
            if (data.success) {
                setNotifyResult({ sent: data.sent, failed: data.failed || [] })
            } else {
                setNotifyError(data.message || 'Failed to send.')
            }
        } catch {
            setNotifyError('Something went wrong. Please try again.')
        } finally {
            setNotifySending(false)
        }
    }

    const handleDeleteExam = async (id?: string) => {
        const deleteId = id || examId;
        if (!deleteId) return;

        try {
            setLoading(true);
            const res = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${deleteId}`,
                { method: "DELETE", headers: { Authorization: `Bearer ${user?.token}` } }
            );
            const data = await res.json();

            if (data.success) {
                setMessage({ type: "success", text: "Exam deleted successfully" });
                if (deleteId === examId) {
                    setExamId?.("");
                    setTitle("");
                    setDescription("");
                    setFormat("separate");
                    setSharedStart("");
                    setSharedEnd("");
                    setRounds([
                        { roundType: "mcq",     enabled: false, pickCount: 10, timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "coding",  enabled: false, pickCount: 1,  timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "tr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "hr",      enabled: false, pickCount: 5,  timeSeconds: 600,  startDateTime: "", endDateTime: "", passPercentage: 40 },
                        { roundType: "english", enabled: false, pickCount: 50, timeSeconds: 1800, startDateTime: "", endDateTime: "", passPercentage: 40 },
                    ]);
                }
                // Refresh list
                const refreshRes = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exams`,
                    { headers: { Authorization: `Bearer ${user?.token}` } }
                );
                const refreshData = await refreshRes.json();
                setExamList(refreshData.exams || []);
            } else {
                setMessage({ type: "error", text: data.message || "Delete failed" });
            }
        } catch (err) {
            setMessage({ type: "error", text: "Something went wrong" });
        } finally {
            setLoading(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    // Saves the exam with every picked round (one save in step 3). Returns true when saved.
    const handleSaveRound = async (roundType?: string): Promise<boolean> => {
        const combined = format === "combined";
        const fail = (text: string) => { setMessage({ type: 'error', text }); setTimeout(() => setMessage(null), 5000); return false; };
        if (!title.trim()) return fail('Please enter an exam title first (step 1).');
        const picked = rounds.filter(r => r.enabled);
        if (!picked.length) return fail('Pick at least one round (step 2).');
        if (combined) {
            if (!sharedStart || !sharedEnd) return fail('Set when the exam opens and closes.');
            const windowMin = (new Date(sharedEnd).getTime() - new Date(sharedStart).getTime()) / 60000;
            if (windowMin <= 0) return fail('The exam must close after it opens.');
            if (windowMin < totalMinutes) return fail(`The exam window must be at least ${totalMinutes} minutes — the total time of all parts.`);
        } else {
            const toCheck = roundType ? picked.filter(r => r.roundType === roundType) : picked;
            for (const r of toCheck) {
                const label = roundIcons[r.roundType].label;
                if (!r.startDateTime || !r.endDateTime) return fail(`Set the start and end for ${label}.`);
                if (new Date(r.endDateTime) <= new Date(r.startDateTime)) return fail(`${label} must end after it starts.`);
            }
        }
        setSavingRound(roundType || "all");
        try {
            const toISOString = (localDateTime: string) => new Date(localDateTime).toISOString();
            const enabledRounds = rounds
                .filter(r => r.enabled)
                .map(r => (combined ? { ...r, startDateTime: sharedStart, endDateTime: sharedEnd } : r))
                .filter(r => r.startDateTime && r.endDateTime);
            const url = examId
                ? `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam/${examId}`
                : `${import.meta.env.VITE_API_BASE_URL}/api/assessment/admin/exam`;
            const method = examId ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
                body: JSON.stringify({
                    title: title.trim(),
                    description: description.trim(),
                    rounds: enabledRounds.map(r => ({
                        roundType: r.roundType,
                        enabled: r.enabled,
                        pickCount: r.pickCount,
                        timeSeconds: r.timeSeconds,
                        startDateTime: toISOString(r.startDateTime),
                        endDateTime: toISOString(r.endDateTime),
                        passPercentage: r.passPercentage,
                    })),
                    format: combined ? "combined" : "separate",
                    branch,
                    joiningYear,
                    isFree,
                }),
            });
            const data = await res.json();
            if (data.success) {
                if (!examId && data.examId) setExamId?.(data.examId);
                if (data.exam) {
                    setSavedRoundTypes(new Set(data.exam.rounds.map((r: any) => r.roundType)));
                    onSave?.(data.exam);
                }
                if (examId) fetchReadiness();
                refreshExamList();
                setMessage({ type: 'success', text: 'Exam saved as a draft — now add the questions.' });
                return true;
            } else {
                setMessage({ type: 'error', text: data.message || 'Failed to save the exam.' });
                return false;
            }
        } catch (err) {
            console.error(err);
            setMessage({ type: 'error', text: 'Something went wrong. Please try again.' });
            return false;
        } finally {
            setSavingRound(null);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    const fmtShort = (local: string) =>
        local ? new Date(local).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

    const selectedExam = examList.find((e) => e._id === examId);
    // Questions missing in any picked round — checked here too, so a stale or unreachable server
    // can never make an empty exam look publishable
    const emptyRounds = rounds.filter((r) => r.enabled && savedRoundTypes.has(r.roundType) && !fromResume(r.roundType) && (questionCounts[r.roundType] ?? 0) === 0);
    const canPublish = !!readiness?.ready && emptyRounds.length === 0;
    const enabledCount = rounds.filter((r) => r.enabled).length;
    const combined = format === "combined";
    const parts = rounds.filter((r) => r.enabled);
    const totalMinutes = Math.round(parts.reduce((t, r) => t + r.timeSeconds, 0) / 60);
    const partLetter = (roundType: RoundType) => PART_LETTERS[parts.findIndex((r) => r.roundType === roundType)] || "";
    const fmtMinutes = (m: number) => {
        const h = Math.floor(m / 60), mins = m % 60;
        if (h === 0) return `${mins} Min`;
        return `${h} ${h === 1 ? "Hr" : "Hrs"}${mins ? ` ${mins} Min` : ""}`;
    };
    const toggleChip = (list: string[], value: string, set: (v: string[]) => void) =>
        set(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

    const uploadTitle: Record<RoundType, string> = {
        mcq: 'MCQ Questions',
        coding: 'Code Challenges',
        tr: 'Technical Interview Questions',
        hr: 'HR Interview Questions',
        english: 'English Assessment',
    };

    // Which exam is open + exam-level actions; shown at the right end of each step's header
    const examBar = (
        <div className="afc-exambar">
            {examId && (
                <>
                    <CopyExamLinkButton icon examId={examId} published={!!readiness?.published} />
                    <button type="button" className="aui-icon-btn" onClick={() => selectedExam && openNotify(selectedExam)} disabled={!selectedExam || !readiness?.published}
                        title={readiness?.published ? 'Email students about this exam' : 'Publish the exam before notifying students'} aria-label="Notify students">
                        <FaEnvelope size={12} />
                    </button>
                    <button type="button" className="aui-icon-btn afc-delete" onClick={() => setConfirmDelete(true)} disabled={loading} title="Delete exam" aria-label="Delete exam">
                        <FaTrash size={11} />
                    </button>
                </>
            )}
            <ExamPicker exams={examList} value={examId || ''} onChange={handleExamChange} />
        </div>
    );

    return (
        <>
            {/* Toast — per-round saves happen far down the page, so feedback floats top-right */}
            {message && (
                <div className={`aui-alert afc-toast ${message.type === 'success' ? 'aui-alert-success' : ''}`} role="status">
                    {message.type === 'success' ? <FaCheckCircle /> : <FaExclamationTriangle />}
                    <span>{message.text}</span>
                    <button type="button" className="aui-alert-close" onClick={() => setMessage(null)} aria-label="Dismiss"><FaTimes size={11} /></button>
                </div>
            )}

            {/* ── Stepper ── */}
            {(() => {
                const steps = [
                    { n: 1, title: 'Details', sub: title.trim() ? title.trim() : 'Name & audience' },
                    { n: 2, title: 'Rounds', sub: enabledCount ? `${enabledCount} picked${enabledCount > 1 ? (combined ? ' · one sitting' : ' · separate days') : ''}` : 'Pick rounds' },
                    { n: 3, title: 'Schedule', sub: examId ? 'Saved' : 'Dates & timing' },
                    { n: 4, title: 'Questions', sub: examId ? `${parts.reduce((t, r) => t + (questionCounts[r.roundType] ?? 0), 0)} added` : 'Upload' },
                    { n: 5, title: 'Publish', sub: readiness ? (readiness.published ? 'Published' : readiness.ready ? 'Ready' : `${readiness.errors} to fix`) : 'Review' },
                ];
                // A step can be opened once everything before it is in place
                const reachable = (n: number) => n === 1 || (n === 2 && !!title.trim()) || (n === 3 && !!title.trim() && enabledCount > 0)
                    || (n === 4 && !!examId) || (n === 5 && !!examId && (emptyRounds.length === 0 || !!readiness?.published));
                const current = steps.find((st) => st.n === step);
                return (
                    <div className="afc-stepper-card">
                        <div className="afc-stepper-top">
                            <span className="afc-stepper-label">Step {step} of {steps.length}</span>
                            <span className="afc-stepper-title">{current?.title}</span>
                        </div>
                        <ol className="afc-stepper" aria-label="Exam setup steps">
                            {steps.map((st) => {
                                const done = st.n < step && reachable(st.n);
                                const cls = st.n === step ? ' is-current' : done ? ' is-done' : reachable(st.n) ? ' is-open' : '';
                                return (
                                    <li key={st.n} className={`afc-step${cls}`}>
                                        <button type="button" onClick={() => reachable(st.n) && setStep(st.n)} disabled={!reachable(st.n)} aria-current={st.n === step ? 'step' : undefined}>
                                            <span className="afc-step-num">{done ? <FaCheck size={11} /> : st.n}</span>
                                            <span className="afc-step-text"><strong>{st.title}</strong><small>{st.sub}</small></span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                );
            })()}

            {/* ── Step 1 · Details ── */}
            {step === 1 && (
                <div className="aui-card">
                    <div className="aui-toolbar">
                        <div className="aui-toolbar-title">
                            <h3>Exam details {!examId && <span className="aui-badge aui-badge-orange afc-title-badge">New</span>}</h3>
                            <p>{examId ? 'The title is locked once the exam is created. Other changes are saved in step 3.' : 'Name the exam and choose who can take it'}</p>
                        </div>
                        <div className="afc-toolbar-right">
                            {examBar}
                        </div>
                    </div>
                <div className="afc-body">
                    <div className="aui-field">
                        <label className="aui-label" htmlFor="afc-title">Exam Title</label>
                        <input
                            id="afc-title"
                            className="aui-input"
                            value={title}
                            disabled={!!examId}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Full Stack Developer Assessment"
                        />
                    </div>

                    <div className="aui-field">
                        <label className="aui-label" htmlFor="afc-desc">Description <span className="aui-optional">Shown to students</span></label>
                        <textarea
                            id="afc-desc"
                            className="aui-input afc-textarea"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Instructions students will see before starting the exam"
                            rows={3}
                        />
                    </div>

                    {/* Audience — an explicit "All" chip per row instead of "leave empty" */}
                    <div className="afc-audience">
                        <div className="afc-audience-head">
                            <span className="aui-label">Who can take this exam</span>
                            <span className="afc-summary">
                                <FaUsers size={11} /> Visible to:{' '}
                                <b>{branch.length ? branch.join(', ') : 'All branches'}</b>
                                <i>·</i>
                                <b>{joiningYear.length ? `${[...joiningYear].sort().reverse().join(', ')} batch${joiningYear.length > 1 ? 'es' : ''}` : 'All batches'}</b>
                                <i>·</i>
                                <b>{isFree ? 'Public' : 'Private'}</b>
                            </span>
                        </div>
                        {([
                            { label: 'Branch', hint: 'Pick one or more', values: BRANCHES, list: branch, set: setBranch },
                            { label: 'Joining year', hint: 'Student batch', values: JOINING_YEARS, list: joiningYear, set: setJoiningYear },
                        ]).map((group) => (
                            <div key={group.label} className="afc-aud-row">
                                <div className="afc-aud-label">
                                    <strong>{group.label}</strong>
                                    <small>{group.list.length ? `${group.list.length} selected` : group.hint}</small>
                                </div>
                                <div className="afc-chips">
                                    <button type="button" className={`afc-chip afc-chip-all${group.list.length === 0 ? ' is-active' : ''}`} aria-pressed={group.list.length === 0} onClick={() => group.set([])}>
                                        {group.list.length === 0 && <FaCheck size={9} />} All
                                    </button>
                                    <span className="afc-chip-sep" aria-hidden="true" />
                                    {group.values.map((v) => (
                                        <button key={v} type="button" className={`afc-chip${group.list.includes(v) ? ' is-active' : ''}`} aria-pressed={group.list.includes(v)} onClick={() => toggleChip(group.list, v, group.set)}>
                                            {group.list.includes(v) && <FaCheck size={9} />} {v}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                        <div className="afc-aud-row">
                            <div className="afc-aud-label">
                                <strong>Access</strong>
                                <small>Public or private</small>
                            </div>
                            <div className="afc-chips">
                                <button type="button" className={`afc-chip${!isFree ? ' is-active' : ''}`} aria-pressed={!isFree} onClick={() => setIsFree(false)}>
                                    {!isFree && <FaCheck size={9} />} Private
                                    <span className="afc-tip" tabIndex={0} aria-label="Private: only students who purchased Final Assessment can take this exam" onClick={(e) => e.stopPropagation()}>
                                        <FaInfoCircle size={11} />
                                        <span className="afc-tip-box" role="tooltip"><b>Private</b>Only students who purchased Final Assessment can take this exam.</span>
                                    </span>
                                </button>
                                <button type="button" className={`afc-chip afc-chip-free${isFree ? ' is-active' : ''}`} aria-pressed={isFree} onClick={() => setIsFree(true)}>
                                    {isFree && <FaCheck size={9} />} Public
                                    <span className="afc-tip" tabIndex={0} aria-label="Public: any student can take this exam, even without purchasing" onClick={(e) => e.stopPropagation()}>
                                        <FaInfoCircle size={11} />
                                        <span className="afc-tip-box" role="tooltip"><b>Public</b>Any student in the selected branches and batches can take this exam — no purchase needed.</span>
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                    <div className="afc-step-foot">
                        <span />
                        <button type="button" className="aui-btn aui-btn-primary" onClick={() => (title.trim() ? setStep(2) : setMessage({ type: 'error', text: 'Please enter an exam title.' }))}>
                            Next: pick rounds <FaChevronRight size={10} />
                        </button>
                    </div>
                </div>
            )}

            {/* ── Step 2 · Rounds ── */}
            {step === 2 && (
                <div className="aui-card">
                    <div className="aui-toolbar">
                        <div className="aui-toolbar-title">
                            <h3>Which rounds does this exam have?</h3>
                            <p>Pick one or more. You’ll set their dates in the next step.</p>
                        </div>
                        <div className="afc-toolbar-right">
                            <span className="aui-badge aui-badge-muted">{enabledCount} picked</span>
                            {examBar}
                        </div>
                    </div>

                    <div className="afc-pick-grid">
                        {rounds.map((round, index) => {
                            const info = roundIcons[round.roundType];
                            const Icon = info.icon;
                            const letter = combined && round.enabled ? partLetter(round.roundType) : '';
                            return (
                                <button key={round.roundType} type="button" className={`afc-pick${round.enabled ? ' is-on' : ''}`} style={{ '--afc-tone': info.color } as React.CSSProperties}
                                    onClick={() => pickRound(index)} aria-pressed={round.enabled}>
                                    <span className="afc-pick-check" aria-hidden="true">{round.enabled && <FaCheck size={9} />}</span>
                                    <span className="afc-pick-icon"><Icon /></span>
                                    <strong>{info.label}</strong>
                                    <small>{info.description}</small>
                                    {letter && <span className="afc-pick-letter">Part {letter}</span>}
                                </button>
                            );
                        })}
                    </div>

                    {enabledCount > 0 && (
                        <div className="afc-pick-note">
                            {enabledCount === 1 ? (
                                <><FaInfoCircle /> A single test — you’ll set its date and time in the next step.</>
                            ) : (
                                <>
                                    <FaLayerGroup /> <span>These {enabledCount} rounds run as <b>one exam in one sitting</b>:</span>
                                    {parts.map((r, i) => (
                                        <span key={r.roundType} className="afc-pick-note-part" style={{ '--afc-tone': roundIcons[r.roundType].color } as React.CSSProperties}>
                                            <b>{PART_LETTERS[i]}</b> {roundIcons[r.roundType].label}
                                        </span>
                                    ))}
                                    <span className="afc-pick-note-sub">Students can move between parts. Pick in the order you want the parts.</span>
                                </>
                            )}
                        </div>
                    )}

                    <div className="afc-step-foot">
                        <button type="button" className="aui-btn" onClick={() => setStep(1)}><FaChevronRight size={10} className="afc-back-icon" /> Back</button>
                        <button type="button" className="aui-btn aui-btn-primary" onClick={() => (enabledCount ? setStep(3) : setMessage({ type: 'error', text: 'Pick at least one round.' }))}>
                            Next: schedule <FaChevronRight size={10} />
                        </button>
                    </div>
                </div>
            )}

            {/* ── Step 3 · Schedule & settings ── */}
            {step === 3 && (
                <div className="aui-card">
                    <div className="aui-toolbar">
                        <div className="aui-toolbar-title">
                            <h3>Schedule &amp; settings</h3>
                            <p>{combined
                                ? 'One window for the whole exam — students take the parts back to back'
                                : enabledCount > 1 ? 'Each round opens on its own date and time' : 'When the exam opens, how long it runs and the pass mark'}</p>
                        </div>
                        <div className="afc-toolbar-right">
                            {startedRoundTypes.size > 0 && <span className="aui-badge aui-badge-red"><FaLock size={8} /> Students have started · locked</span>}
                            {examBar}
                        </div>
                    </div>

                    {(() => {
                        const locked = startedRoundTypes.size > 0;
                        // One round, or one sitting: a single window. Older "separate" exams keep per-round dates in the table.
                        const perRoundDates = !combined && parts.length > 1;
                        const single = !combined && parts.length === 1 ? parts[0] : null;
                        const singleIdx = single ? rounds.indexOf(single) : -1;
                        const winStart = combined ? sharedStart : single?.startDateTime || '';
                        const winEnd = combined ? sharedEnd : single?.endDateTime || '';
                        const setWinStart = (v: string) => (combined ? setSharedStart(v) : singleIdx >= 0 && updateRound(singleIdx, 'startDateTime', v));
                        const setWinEnd = (v: string) => (combined ? setSharedEnd(v) : singleIdx >= 0 && updateRound(singleIdx, 'endDateTime', v));
                        const windowMin = winStart && winEnd ? Math.round((new Date(winEnd).getTime() - new Date(winStart).getTime()) / 60000) : 0;
                        const winState = !winStart || !winEnd ? 'empty' : windowMin <= 0 ? 'bad' : windowMin < totalMinutes ? 'short' : 'ok';
                        const hasWindow = winState !== 'empty' && winState !== 'bad';
                        // Durations live inside the window: a part can use at most what the other parts leave
                        const maxFor = (round: RoundConfig) => hasWindow
                            ? Math.max(1, windowMin - (totalMinutes - Math.round(round.timeSeconds / 60)))
                            : 600;
                        const setDuration = (index: number, round: RoundConfig, minutes: number) => {
                            const m = Math.max(1, Math.min(Math.round(minutes) || 1, maxFor(round)));
                            updateRound(index, 'timeSeconds', m * 60);
                        };
                        // Window got shorter than the parts: share it out in proportion to their current durations
                        const fitToWindow = () => {
                            if (!hasWindow || !totalMinutes) return;
                            let left = windowMin;
                            const shares = parts.map((r, i) => {
                                const m = i === parts.length - 1 ? left : Math.max(1, Math.floor((r.timeSeconds / 60) * windowMin / totalMinutes));
                                left -= m;
                                return m;
                            });
                            setRounds((prev) => prev.map((r) => {
                                const at = parts.findIndex((x) => x.roundType === r.roundType);
                                return at >= 0 ? { ...r, timeSeconds: Math.max(1, shares[at]) * 60 } : r;
                            }));
                        };
                        return (
                            <div className="afc-s3">
                                {!perRoundDates && (
                                    <div className="afc-s3-section">
                                        <div className="afc-s3-head">
                                            <h4>Exam window</h4>
                                            <p>{combined ? 'Students can start any time in this window and move between the parts.' : 'When students can take this test.'}</p>
                                        </div>
                                        <div className="afc-s3-window">
                                            <div className="aui-field">
                                                <label className="aui-label"><FaCalendarAlt size={10} /> Opens</label>
                                                <input type="datetime-local" className="aui-input" value={winStart} onChange={(e) => setWinStart(e.target.value)} disabled={locked} />
                                            </div>
                                            <div className="aui-field">
                                                <label className="aui-label"><FaClock size={10} /> Closes</label>
                                                <input type="datetime-local" className="aui-input" value={winEnd} onChange={(e) => setWinEnd(e.target.value)} disabled={locked} />
                                            </div>
                                            <div className={`afc-s3-summary is-${winState}`}>
                                                <span className="afc-s3-summary-label">{winState === 'empty' ? 'Window' : 'Window length'}</span>
                                                <strong>{winState === 'empty' ? 'Set both times' : winState === 'bad' ? 'Closes before it opens' : fmtMinutes(windowMin)}</strong>
                                                <small>
                                                    {winState === 'short'
                                                        ? <><FaExclamationTriangle size={9} /> Needs at least {fmtMinutes(totalMinutes)}</>
                                                        : winState === 'ok'
                                                            ? <><FaCheckCircle size={9} /> {combined ? 'Parts' : 'Test'} take {fmtMinutes(totalMinutes)} — fits</>
                                                            : `${combined ? 'Parts need' : 'Test takes'} ${fmtMinutes(totalMinutes)}`}
                                                </small>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="afc-s3-section">
                                    <div className="afc-s3-head">
                                        <h4>{combined ? `Parts (${parts.length})` : perRoundDates ? 'Rounds' : 'Settings'}</h4>
                                        <p>{combined ? 'Order, size and timing of each part. Each part has its own timer.' : 'How many questions each student gets, the time limit and the pass mark.'}</p>
                                    </div>
                                    <div className={`afc-s3-table${perRoundDates ? ' has-dates' : ''}${combined ? ' has-order' : ''}`} role="table">
                                        <div className="afc-s3-row is-head" role="row">
                                            <span role="columnheader">{combined ? 'Part' : 'Round'}</span>
                                            <span role="columnheader">Questions / student</span>
                                            <span role="columnheader">Duration</span>
                                            <span role="columnheader">Pass mark</span>
                                            {perRoundDates && <><span role="columnheader">Starts</span><span role="columnheader">Ends</span></>}
                                            {combined && <span role="columnheader" className="afc-s3-order-h">Order</span>}
                                        </div>
                                        {parts.map((round, partPos) => {
                                            const index = rounds.indexOf(round);
                                            const info = roundIcons[round.roundType];
                                            const RoundIcon = info.icon;
                                            const letter = combined ? partLetter(round.roundType) : '';
                                            return (
                                                <div key={round.roundType} className="afc-s3-row" role="row" style={{ '--afc-tone': info.color } as React.CSSProperties}>
                                                    <div className="afc-s3-name" role="cell">
                                                        <span className="afc-s3-badge">{letter || <RoundIcon />}</span>
                                                        <span className="aui-stack">
                                                            <strong>{info.label}</strong>
                                                            <small>{info.description}</small>
                                                        </span>
                                                    </div>
                                                    <div role="cell">
                                                        <input type="number" min={1} max={50} className="aui-input" aria-label={`${info.label} questions per student`} value={round.pickCount} disabled={locked} onChange={(e) => updateRound(index, 'pickCount', Number(e.target.value))} />
                                                    </div>
                                                    <div role="cell" className="aui-input-group afc-suffix" title={hasWindow ? `Up to ${fmtMinutes(maxFor(round))} fits in the window` : undefined}>
                                                        <input type="number" min={1} max={maxFor(round)} step={1} className="aui-input" aria-label={`${info.label} duration in minutes`} value={Math.round(round.timeSeconds / 60)} disabled={locked}
                                                            onChange={(e) => setDuration(index, round, Number(e.target.value))} />
                                                        <span>Min</span>
                                                    </div>
                                                    <div role="cell" className="aui-input-group afc-suffix">
                                                        <input type="number" min={0} max={100} className="aui-input" aria-label={`${info.label} pass mark`} value={round.passPercentage} disabled={locked} onChange={(e) => updateRound(index, 'passPercentage', Number(e.target.value))} />
                                                        <span>%</span>
                                                    </div>
                                                    {perRoundDates && (
                                                        <>
                                                            <div role="cell"><input type="datetime-local" className="aui-input" aria-label={`${info.label} starts`} value={round.startDateTime} disabled={locked} onChange={(e) => updateRound(index, 'startDateTime', e.target.value)} /></div>
                                                            <div role="cell"><input type="datetime-local" className="aui-input" aria-label={`${info.label} ends`} value={round.endDateTime} disabled={locked} onChange={(e) => updateRound(index, 'endDateTime', e.target.value)} /></div>
                                                        </>
                                                    )}
                                                    {combined && (
                                                        <div role="cell" className="afc-s3-order">
                                                            <button type="button" className="aui-icon-btn" onClick={() => moveRound(index, -1)} disabled={locked || partPos === 0} title="Move up" aria-label={`Move ${info.label} up`}><FaArrowUp size={10} /></button>
                                                            <button type="button" className="aui-icon-btn" onClick={() => moveRound(index, 1)} disabled={locked || partPos === parts.length - 1} title="Move down" aria-label={`Move ${info.label} down`}><FaArrowDown size={10} /></button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        <div className={`afc-s3-row is-total${winState === 'short' ? ' is-over' : ''}`} role="row">
                                            <span role="cell">{combined ? 'Total' : 'Time'}</span>
                                            <span role="cell" />
                                            <span role="cell" className="afc-s3-total">
                                                <b>{fmtMinutes(totalMinutes)}</b>
                                                {hasWindow && <small>of {fmtMinutes(windowMin)} window</small>}
                                            </span>
                                            <span role="cell" className="afc-s3-total-note">
                                                {!hasWindow ? 'Set the exam window above'
                                                    : winState === 'short'
                                                        ? <>{fmtMinutes(totalMinutes - windowMin)} over the window{' '}
                                                            {!locked && <button type="button" className="aui-btn aui-btn-sm" onClick={fitToWindow}>Fit to window</button>}</>
                                                        : windowMin === totalMinutes ? 'Uses the whole window' : `${fmtMinutes(windowMin - totalMinutes)} spare`}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    <div className="afc-step-foot">
                        <button type="button" className="aui-btn" onClick={() => setStep(2)}><FaChevronRight size={10} className="afc-back-icon" /> Back</button>
                        {startedRoundTypes.size > 0 ? (
                            <button type="button" className="aui-btn aui-btn-primary" onClick={() => setStep(4)}>Next: questions <FaChevronRight size={10} /></button>
                        ) : (
                            <button type="button" className="aui-btn aui-btn-primary" disabled={savingRound === 'all'}
                                onClick={async () => { if (await handleSaveRound()) setStep(4); }}>
                                {savingRound === 'all' ? <><FaSpinner className="aui-spin" style={{ color: '#fff' }} /> Saving…</> : <><FaSave size={11} /> Save &amp; continue</>}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* ── Step 4 · Questions ── */}
            {step === 4 && (
                <div className="aui-card">
                    <div className="aui-toolbar">
                        <div className="aui-toolbar-title">
                            <h3>Add questions</h3>
                            <p>Upload the question bank for each {combined ? 'part' : 'round'}. Each student gets a random set of the size you chose.</p>
                        </div>
                        <div className="afc-toolbar-right">
                            {examBar}
                        </div>
                    </div>
                    <div className="afc-rounds">
                        {parts.map((round) => {
                            const info = roundIcons[round.roundType];
                            const RoundIcon = info.icon;
                            const letter = combined ? partLetter(round.roundType) : '';
                            const count = questionCounts[round.roundType] ?? 0;
                            const isStarted = startedRoundTypes.has(round.roundType);
                            const saved = savedRoundTypes.has(round.roundType);
                            const issues = readiness?.rounds.find((x) => x.roundType === round.roundType)?.issues || [];
                            const isMCQTRHR = round.roundType === 'mcq' || round.roundType === 'tr' || round.roundType === 'hr';
                            const openQuestions = () => isMCQTRHR
                                ? setViewRound({ type: round.roundType as 'mcq' | 'tr' | 'hr', label: info.label })
                                : setUploadRound(round.roundType);
                            return (
                                <div key={round.roundType} className="afc-round is-on" style={{ '--afc-tone': info.color } as React.CSSProperties}>
                                    <div className="afc-round-head">
                                        {letter
                                            ? <span className="afc-round-icon afc-part-letter">{letter}</span>
                                            : <span className="afc-round-icon"><RoundIcon /></span>}
                                        <div className="aui-stack afc-round-name">
                                            <strong>{letter ? <>Part {letter} <i className="afc-part-dot">·</i> {info.label}</> : info.label}</strong>
                                            <small>
                                                {combined
                                                    ? `${round.pickCount} per student · ${fmtMinutes(Math.round(round.timeSeconds / 60))}`
                                                    : <><FaCalendarAlt size={9} /> {fmtShort(round.startDateTime)} → {fmtShort(round.endDateTime)} · {round.pickCount} per student</>}
                                            </small>
                                        </div>
                                        <div className="afc-round-badges">
                                            {fromResume(round.roundType) ? (
                                                // Questions come from each student's resume — nothing to upload
                                                <span className="aui-badge aui-badge-blue">From student's resume</span>
                                            ) : (
                                                <span className={`aui-badge ${count > 0 ? 'aui-badge-blue' : 'aui-badge-muted'}`}>{count} in bank</span>
                                            )}
                                            {saved && (count === 0 && !fromResume(round.roundType)
                                                ? <span className="aui-badge aui-badge-red"><FaTimesCircle size={8} /> No questions</span>
                                                : !readiness
                                                    ? null
                                                    : issues.length === 0
                                                        ? <span className="aui-badge aui-badge-green"><FaCheck size={8} /> Ready</span>
                                                        : <span className={`aui-badge ${issues.some((i) => i.level === 'error') ? 'aui-badge-red' : 'aui-badge-amber'}`}><FaExclamationTriangle size={8} /> {issues.length} issue{issues.length === 1 ? '' : 's'}</span>)}
                                        </div>
                                        <div className="afc-round-actions">
                                            {!saved ? (
                                                <span className="aui-hint">Save step 3 first</span>
                                            ) : isStarted ? (
                                                count > 0 && <button type="button" className="aui-btn aui-btn-soft" onClick={openQuestions}><FaEye size={11} /> View ({count})</button>
                                            ) : (
                                                <>
                                                    {count > 0 && <button type="button" className="aui-btn aui-btn-soft" onClick={openQuestions}><FaListUl size={11} /> View / Edit</button>}
                                                    <button type="button" className={`aui-btn ${fromResume(round.roundType) ? 'aui-btn-soft' : 'aui-btn-primary'}`} onClick={() => setUploadRound(round.roundType)}>
                                                        <FaUpload size={11} /> {round.roundType === 'english' ? 'Manage sections' : fromResume(round.roundType) ? 'Change setting' : count > 0 ? 'Upload more' : 'Upload questions'}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    {issues.length > 0 && (
                                        <div className="afc-round-issues">
                                            {issues.map((i, k) => (
                                                <div key={k} className={`afc-check-item is-${i.level}`}>
                                                    {i.level === 'error' ? <FaTimesCircle /> : <FaExclamationTriangle />} <span>{i.message}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    <div className="afc-step-foot">
                        <button type="button" className="aui-btn" onClick={() => setStep(3)}><FaChevronRight size={10} className="afc-back-icon" /> Back</button>
                        <span className="afc-foot-right">
                            {emptyRounds.length > 0 && (
                                <span className="aui-hint">
                                    <FaInfoCircle /> Upload questions to {emptyRounds.map((r) => roundIcons[r.roundType].label).join(' and ')} to continue
                                </span>
                            )}
                            <button type="button" className="aui-btn aui-btn-primary" onClick={() => setStep(5)}
                                disabled={emptyRounds.length > 0 && !readiness?.published}>
                                Next: review &amp; publish <FaChevronRight size={10} />
                            </button>
                        </span>
                    </div>
                </div>
            )}

            {/* ── Step 5 · Review & publish ── */}
            {step === 5 && examId && (
                <div className="aui-card">
                    <div className="aui-toolbar">
                        <div className="aui-toolbar-title">
                            <h3>
                                {readiness?.published ? 'Published' : 'Review & publish'}{' '}
                                <span className={`aui-badge ${readiness?.published ? 'aui-badge-green' : 'aui-badge-muted'} afc-title-badge`}>
                                    {readiness?.published ? 'Visible to students' : 'Draft · hidden from students'}
                                </span>
                            </h3>
                            <p>
                                {emptyRounds.length > 0 && !readiness?.published
                                    ? `Add questions to ${emptyRounds.map((r) => roundIcons[r.roundType].label).join(' and ')} before publishing (step 4).`
                                    : !readiness ? 'Couldn’t check the exam — make sure the server is up to date, then reopen this step.'
                                    : readiness.published ? 'Students in the selected branches and batches can see this exam.'
                                    : readiness.ready ? 'Everything students need is in place. Publish to make the exam visible.'
                                    : 'Fix the items marked in red (go back to step 4 to add questions), then publish.'}
                            </p>
                        </div>
                        <div className="afc-toolbar-right">
                            {examBar}
                        </div>
                    </div>
                    {readiness?.published && emptyRounds.length > 0 && (
                        <div className="aui-alert afc-live-warn">
                            <FaExclamationTriangle />
                            <span>This exam is <b>visible to students</b> but {emptyRounds.map((r) => roundIcons[r.roundType].label).join(' and ')} {emptyRounds.length > 1 ? 'have' : 'has'} no questions. Move it to draft until the questions are added.</span>
                        </div>
                    )}
                    <ExamShareBox examId={examId} title={selectedExam?.title || ''} published={!!readiness?.published} />
                    <div className="afc-access">
                        <div>
                            <strong>Access: {isFree ? 'Public' : 'Private'}</strong>
                            <small>{isFree ? 'Any student in the selected branches and batches can take it, even without buying Final Assessment.' : 'Only students who bought Final Assessment can take it.'}</small>
                        </div>
                        <button type="button" className={`aui-btn${isFree ? '' : ' afc-access-free'}`} onClick={() => saveAccess(!isFree)} disabled={savingAccess}>
                            {savingAccess ? <><FaSpinner className="aui-spin" /> Saving…</> : isFree ? 'Make it private' : 'Make it public'}
                        </button>
                    </div>
                    {readiness && (
                    <div className="afc-check">
                        {readiness.examIssues.length > 0 && (
                            <div className="afc-check-group">
                                <div className="afc-check-head"><FaCalendarAlt size={11} /> Schedule</div>
                                {readiness.examIssues.map((i, k) => (
                                    <div key={k} className={`afc-check-item is-${i.level}`}>
                                        {i.level === 'error' ? <FaTimesCircle /> : <FaExclamationTriangle />} <span>{i.message}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {readiness.rounds.map((r) => {
                            const info = roundIcons[r.roundType];
                            const Icon = info?.icon || FaList;
                            return (
                                <div key={r.roundType} className="afc-check-group">
                                    <div className="afc-check-head">
                                        <Icon size={11} style={{ color: info?.color }} /> {combined && partLetter(r.roundType) ? `Part ${partLetter(r.roundType)} · ` : ''}{r.label}
                                        <span className="afc-check-count">{r.bank} in bank · {r.pickCount} per student</span>
                                    </div>
                                    {r.issues.length === 0 ? (
                                        <div className="afc-check-item is-ok"><FaCheckCircle /> <span>Ready</span></div>
                                    ) : r.issues.map((i, k) => (
                                        <div key={k} className={`afc-check-item is-${i.level}`}>
                                            {i.level === 'error' ? <FaTimesCircle /> : <FaExclamationTriangle />} <span>{i.message}</span>
                                        </div>
                                    ))}
                                </div>
                            );
                        })}
                    </div>
                    )}
                    <div className="afc-step-foot">
                        <button type="button" className="aui-btn" onClick={() => setStep(4)}><FaChevronRight size={10} className="afc-back-icon" /> Back</button>
                        {readiness?.published ? (
                            <button type="button" className="aui-btn" onClick={() => setPublished(false)} disabled={publishing || startedRoundTypes.size > 0}
                                title={startedRoundTypes.size > 0 ? 'Students have already started — it can’t go back to draft' : 'Hide the exam from students'}>
                                {publishing ? <><FaSpinner className="aui-spin" /> Saving…</> : 'Move to draft'}
                            </button>
                        ) : (
                            <button type="button" className="aui-btn aui-btn-primary" onClick={() => setPublished(true)} disabled={publishing || !canPublish}
                                title={canPublish ? 'Make the exam visible to students' : emptyRounds.length ? `Add questions to ${emptyRounds.map((r) => roundIcons[r.roundType].label).join(', ')} first` : 'Fix the items marked in red first'}>
                                {publishing ? <><FaSpinner className="aui-spin" style={{ color: '#fff' }} /> Publishing…</> : <><FaCheckCircle size={11} /> Publish exam</>}
                            </button>
                        )}
                    </div>
                </div>
            )}

            <style>{`
                .afc-exambar { display: flex; align-items: center; gap: 8px; }
                .afc-toolbar-right { display: flex; align-items: center; gap: 10px; margin-left: auto; flex-wrap: wrap; justify-content: flex-end; }
                .afc-stepper-card { margin-bottom: 1rem; padding: 1rem 1.25rem 1.1rem; border: 1px solid #25282b; border-radius: 14px; background: #111315; }
                .afc-stepper-top { display: flex; align-items: baseline; gap: 10px; margin-bottom: 0.9rem; }
                .afc-stepper-label { color: #ff9a3c; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
                .afc-stepper-title { color: #e5e7eb; font-size: 0.86rem; font-weight: 700; }
                .afc-stepper { display: flex; margin: 0; padding: 0; list-style: none; }
                .afc-step { position: relative; flex: 1; min-width: 0; }
                .afc-step + .afc-step::before { content: ''; position: absolute; top: 17px; left: calc(-50% + 22px); right: calc(50% + 22px); height: 2px; border-radius: 2px; background: #2c3034; transition: background .2s; }
                .afc-step.is-done + .afc-step::before { background: #22c55e; }
                .afc-step button { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; padding: 0 4px; border: 0; background: transparent; color: inherit; text-align: center; cursor: pointer; }
                .afc-step button:disabled { cursor: not-allowed; }
                .afc-step-num { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; border: 2px solid #34383d; background: #17191c; color: #6b7280; font-size: 0.85rem; font-weight: 800; transition: border-color .2s, background .2s, box-shadow .2s; }
                .afc-step.is-open .afc-step-num { border-color: #4a4f55; color: #c4c8cd; }
                .afc-step.is-open button:hover .afc-step-num { border-color: #ff9a3c; }
                .afc-step.is-done .afc-step-num { border-color: #22c55e; background: #22c55e; color: #fff; }
                .afc-step.is-current .afc-step-num { border-color: #ff7a00; background: #ff7a00; color: #fff; box-shadow: 0 0 0 5px rgba(255,122,0,0.16); }
                .afc-step-text { display: flex; flex-direction: column; align-items: center; max-width: 100%; line-height: 1.3; }
                .afc-step-text strong { color: #6b7280; font-size: 0.8rem; font-weight: 700; }
                .afc-step-text small { max-width: 100%; overflow: hidden; color: #4b5056; font-size: 0.7rem; text-overflow: ellipsis; white-space: nowrap; }
                .afc-step.is-open .afc-step-text strong, .afc-step.is-done .afc-step-text strong { color: #c4c8cd; }
                .afc-step.is-done .afc-step-text small { color: #6b7280; }
                .afc-step.is-current .afc-step-text strong { color: #fff; }
                .afc-step.is-current .afc-step-text small { color: #ffb15e; }
                .afc-live-warn { margin: 1rem 1.1rem 0 !important; }
                .afc-s3 { display: flex; flex-direction: column; }
                .afc-s3-section { padding: 1.1rem 1.25rem 1.2rem; border-bottom: 1px solid #202326; }
                .afc-s3-head { margin-bottom: 0.85rem; }
                .afc-s3-head h4 { margin: 0; color: #f1f5f9; font-size: 0.9rem; font-weight: 750; }
                .afc-s3-head p { margin: 2px 0 0; color: #858a90; font-size: 0.76rem; }
                .afc-s3-window { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.85rem; align-items: stretch; }
                .afc-s3-window .aui-field { margin: 0; }
                .afc-s3-summary { display: flex; flex-direction: column; justify-content: center; gap: 2px; padding: 0.55rem 0.9rem; border: 1px solid #2c3034; border-radius: 10px; background: #141618; }
                .afc-s3-summary-label { color: #6b7280; font-size: 0.66rem; font-weight: 750; letter-spacing: 0.06em; text-transform: uppercase; }
                .afc-s3-summary strong { color: #e5e7eb; font-size: 0.95rem; }
                .afc-s3-summary small { display: inline-flex; align-items: center; gap: 5px; color: #858a90; font-size: 0.72rem; }
                .afc-s3-summary.is-ok { border-color: rgba(34,197,94,0.35); background: rgba(34,197,94,0.05); }
                .afc-s3-summary.is-ok small { color: #4ade80; }
                .afc-s3-summary.is-short, .afc-s3-summary.is-bad { border-color: rgba(251,95,103,0.4); background: rgba(251,95,103,0.06); }
                .afc-s3-summary.is-short small, .afc-s3-summary.is-bad strong { color: #fca5a5; }
                .afc-s3-table { --cols: minmax(220px, 1.6fr) repeat(3, minmax(110px, 1fr)); border: 1px solid #25282b; border-radius: 12px; overflow: hidden; }
                .afc-s3-table.has-order { --cols: minmax(220px, 1.6fr) repeat(3, minmax(110px, 1fr)) 84px; }
                .afc-s3-table.has-dates { --cols: minmax(200px, 1.4fr) repeat(3, minmax(100px, 0.8fr)) repeat(2, minmax(190px, 1.2fr)); }
                .afc-s3-row { display: grid; grid-template-columns: var(--cols); gap: 0.85rem; align-items: center; padding: 0.75rem 1rem; border-top: 1px solid #202326; }
                .afc-s3-row:first-child { border-top: 0; }
                .afc-s3-row.is-head { padding-top: 0.6rem; padding-bottom: 0.6rem; background: #141618; color: #858a90; font-size: 0.68rem; font-weight: 750; letter-spacing: 0.05em; text-transform: uppercase; }
                .afc-s3-row.is-total { background: #141618; color: #858a90; font-size: 0.78rem; font-weight: 700; }
                .afc-s3-row.is-total b { color: #fff; }
                .afc-s3-row.is-total small { margin-left: 6px; color: #6b7280; font-weight: 600; }
                .afc-s3-total-note { grid-column: span 2; display: flex; align-items: center; gap: 10px; justify-content: flex-end; color: #6b7280; font-weight: 600; }
                .afc-s3-row.is-over { background: rgba(251,95,103,0.06); }
                .afc-s3-row.is-over .afc-s3-total-note { color: #fca5a5; }
                .afc-s3-row .aui-input { height: 40px; }
                .afc-s3-name { display: flex; align-items: center; gap: 12px; min-width: 0; }
                .afc-s3-name strong { color: #f1f5f9; font-size: 0.86rem; }
                .afc-s3-name small { color: #6b7280; font-size: 0.72rem; }
                .afc-s3-badge { display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; border-radius: 10px; background: color-mix(in srgb, var(--afc-tone) 16%, transparent); color: var(--afc-tone); font-size: 0.9rem; font-weight: 800; }
                .afc-s3-order, .afc-s3-order-h { display: flex; justify-content: flex-end; gap: 6px; }
                .afc-s3-order .aui-icon-btn { width: 32px; height: 32px; }
                @media (max-width: 991.98px) {
                    .afc-s3-window { grid-template-columns: 1fr 1fr; }
                    .afc-s3-summary { grid-column: 1 / -1; }
                    .afc-s3-table { --cols: 1fr 1fr; }
                    .afc-s3-table.has-order, .afc-s3-table.has-dates { --cols: 1fr 1fr; }
                    .afc-s3-row.is-head { display: none; }
                    .afc-s3-name { grid-column: 1 / -1; }
                }
                .afc-step-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0.85rem 1.1rem; border-top: 1px solid #202326; }
                .afc-back-icon { transform: rotate(180deg); }
                .afc-foot-right { display: flex; align-items: center; gap: 12px; }
                .afc-foot-right .aui-hint { display: inline-flex; align-items: center; gap: 6px; }
                .afc-pick-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0.65rem; padding: 1rem 1.1rem; }
                .afc-pick { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 0.9rem 0.9rem 0.85rem; border: 1px solid #2c3034; border-radius: 12px; background: #141618; color: inherit; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
                .afc-pick:hover { border-color: #444a50; }
                .afc-pick.is-on { border-color: color-mix(in srgb, var(--afc-tone) 65%, transparent); background: color-mix(in srgb, var(--afc-tone) 8%, #141618); }
                .afc-pick-icon { display: grid; place-items: center; width: 34px; height: 34px; margin-bottom: 4px; border-radius: 10px; background: color-mix(in srgb, var(--afc-tone) 14%, transparent); color: var(--afc-tone); font-size: 0.9rem; }
                .afc-pick strong { color: #f1f5f9; font-size: 0.86rem; }
                .afc-pick small { color: #858a90; font-size: 0.74rem; }
                .afc-pick-check { position: absolute; top: 0.75rem; right: 0.75rem; display: grid; place-items: center; width: 18px; height: 18px; border: 1.5px solid #4a4f55; border-radius: 5px; color: #fff; }
                .afc-pick.is-on .afc-pick-check { border-color: var(--afc-tone); background: var(--afc-tone); }
                .afc-pick-letter { margin-top: 4px; padding: 2px 8px; border-radius: 99px; background: color-mix(in srgb, var(--afc-tone) 18%, transparent); color: var(--afc-tone); font-size: 0.68rem; font-weight: 800; }
                .afc-format-grid.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .afc-pick-note { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 1.1rem 1rem; padding: 0.7rem 0.9rem; border: 1px solid rgba(255,122,0,0.25); border-radius: 11px; background: rgba(255,122,0,0.06); color: #c4c8cd; font-size: 0.8rem; }
                .afc-pick-note > svg { color: #ff9a3c; flex: 0 0 auto; }
                .afc-pick-note b { color: #fff; }
                .afc-pick-note-part { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 3px; border: 1px solid color-mix(in srgb, var(--afc-tone) 40%, transparent); border-radius: 99px; background: color-mix(in srgb, var(--afc-tone) 10%, transparent); font-weight: 650; }
                .afc-pick-note-part b { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--afc-tone); font-size: 0.68rem; }
                .afc-pick-note-sub { flex-basis: 100%; color: #858a90; font-size: 0.74rem; }
                .afc-round-issues { padding: 0 1.1rem 0.85rem calc(1.1rem + 48px); }
                .afc-check { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; padding: 1rem 1.1rem 1.1rem; }
                .afc-check-group { padding: 0.75rem 0.85rem; border: 1px solid #25282b; border-radius: 11px; background: #111315; }
                .afc-check-head { display: flex; align-items: center; gap: 7px; margin-bottom: 0.5rem; color: #e5e7eb; font-size: 0.8rem; font-weight: 700; flex-wrap: wrap; }
                .afc-check-count { margin-left: auto; color: #6b7280; font-size: 0.7rem; font-weight: 600; }
                .afc-check-item { display: flex; align-items: flex-start; gap: 7px; padding: 3px 0; font-size: 0.77rem; line-height: 1.45; }
                .afc-check-item svg { flex: 0 0 auto; margin-top: 3px; font-size: 0.72rem; }
                .afc-check-item.is-ok { color: #45dd75; }
                .afc-check-item.is-error { color: #fca5a5; }
                .afc-check-item.is-warning { color: #fcd34d; }
                .afc-toast { position: fixed; top: 20px; right: 20px; z-index: 1080; width: min(420px, calc(100vw - 40px)); margin: 0 !important; box-shadow: 0 14px 34px rgba(0,0,0,0.55); backdrop-filter: blur(8px); animation: afc-in 0.25s ease-out; }
                .afc-toast:not(.aui-alert-success) { background: rgba(40, 14, 16, 0.95); }
                .afc-toast.aui-alert-success { background: rgba(10, 32, 18, 0.95); }
                @keyframes afc-in { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }

                .afc-title-badge { margin-left: 8px; vertical-align: 2px; }
                .afc-picker { position: relative; }
                .afc-picker-trigger { display: flex; align-items: center; gap: 10px; width: 300px; height: 44px; padding: 0 0.7rem 0 0.4rem; border: 1px solid #34383d; border-radius: 9px; background: #17191c; color: #e6e8ea; text-align: left; transition: border-color 0.15s, box-shadow 0.15s; }
                .afc-picker-trigger:hover { border-color: #4a4f55; }
                .afc-picker-trigger.is-open, .afc-picker-trigger:focus-visible { border-color: rgba(255,122,0,0.75); box-shadow: 0 0 0 2px rgba(255,122,0,0.12); outline: none; }
                .afc-picker-icon { display: grid; place-items: center; width: 32px; height: 32px; flex: 0 0 32px; border-radius: 8px; background: rgba(56,189,248,0.12); color: #38bdf8; font-size: 0.8rem; }
                .afc-picker-icon.is-new { background: rgba(255,122,0,0.13); color: #ff9a3c; }
                .afc-picker-text { display: flex; flex: 1; min-width: 0; flex-direction: column; line-height: 1.2; }
                .afc-picker-text small { color: #858a90; font-size: 0.64rem; font-weight: 650; letter-spacing: 0.04em; text-transform: uppercase; }
                .afc-picker-text strong { overflow: hidden; color: #f1f5f9; font-size: 0.82rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
                .afc-picker-caret { color: #9aa0a6; font-size: 0.62rem; transition: transform 0.15s; }
                .afc-picker-trigger.is-open .afc-picker-caret { transform: rotate(180deg); }
                /* Same width as the trigger, lined up with both of its edges */
                .afc-picker-menu { position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 60; width: auto; overflow: hidden; border: 1px solid #34383d; border-radius: 11px; background: #17191c; box-shadow: 0 18px 40px rgba(0,0,0,0.6); }
                .afc-picker-head { display: flex; align-items: center; justify-content: space-between; padding: 0.6rem 0.8rem 0.45rem; color: #9da2a8; font-size: 0.66rem; font-weight: 750; letter-spacing: 0.06em; text-transform: uppercase; }
                .afc-picker-search { position: relative; margin: 0 0.5rem 0.4rem; }
                .afc-picker-search svg { position: absolute; top: 50%; left: 10px; color: #6b7280; font-size: 0.7rem; transform: translateY(-50%); }
                .afc-picker-search input { width: 100%; height: 32px; padding: 0 0.6rem 0 1.9rem; border: 1px solid #2c3034; border-radius: 7px; outline: none; background: #111315; color: #e6e8ea; font-size: 0.78rem; }
                .afc-picker-search input:focus { border-color: rgba(255,122,0,0.6); }
                .afc-picker-menu ul { max-height: 280px; margin: 0; padding: 0 0.35rem 0.35rem; overflow-y: auto; list-style: none; }
                .afc-picker-menu li button { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 0.5rem 0.6rem; border: 0; border-radius: 7px; background: transparent; text-align: left; }
                .afc-picker-menu li button:hover { background: #23262a; }
                .afc-picker-menu li button.is-active { background: rgba(255,122,0,0.1); }
                .afc-picker-menu li button.is-active strong { color: #ffb15e; }
                .afc-picker-menu li button > svg { flex: 0 0 auto; color: #ff7a00; font-size: 0.75rem; }
                .afc-picker-empty { padding: 0.75rem 0.6rem; color: #6b7280; font-size: 0.78rem; }
                .afc-picker-new { display: flex; align-items: center; gap: 8px; width: 100%; padding: 0.7rem 0.95rem; border: 0; border-top: 1px solid #2c3034; background: #131518; color: #ff9a3c; font-size: 0.8rem; font-weight: 650; text-align: left; }
                .afc-picker-new:hover { background: rgba(255,122,0,0.08); color: #ffb15e; }

                .afc-audience { margin-top: 0.25rem; padding-top: 1rem; border-top: 1px solid #202326; }
                .afc-audience-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
                .afc-summary { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border: 1px solid rgba(255,122,0,0.25); border-radius: 99px; background: rgba(255,122,0,0.07); color: #a6abb0; font-size: 0.74rem; }
                .afc-summary svg { color: #ff9a3c; }
                .afc-summary b { color: #f1f5f9; font-weight: 650; }
                .afc-summary i { color: #4b5056; font-style: normal; }
                .afc-aud-row { display: grid; grid-template-columns: 150px minmax(0, 1fr); align-items: center; gap: 1rem; padding: 0.7rem 0; border-bottom: 1px dashed #24272b; }
                .afc-aud-row:last-child { border-bottom: 0; padding-bottom: 0.2rem; }
                .afc-aud-label { display: flex; flex-direction: column; gap: 2px; }
                .afc-aud-label strong { color: #e5e7eb; font-size: 0.8rem; font-weight: 650; }
                .afc-aud-label small { color: #6b7280; font-size: 0.7rem; }
                .afc-chip-sep { width: 1px; height: 20px; margin: 0 4px; align-self: center; background: #2c3034; }
                .afc-tip { position: relative; display: inline-flex; align-items: center; margin-left: 4px; color: #6b7280; cursor: help; outline: none; }
                .afc-tip:hover, .afc-tip:focus { color: #e5e7eb; }
                .afc-tip-box { position: absolute; bottom: calc(100% + 10px); left: 50%; transform: translateX(-50%); z-index: 20; width: 240px; padding: 8px 10px; border: 1px solid #2c3034; border-radius: 8px; background: #0f1113; box-shadow: 0 8px 24px rgba(0,0,0,0.45); color: #a6abb0; font-size: 0.72rem; font-weight: 500; line-height: 1.45; text-align: left; white-space: normal; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .12s; }
                .afc-tip-box b { display: block; margin-bottom: 2px; color: #f1f5f9; font-weight: 650; }
                .afc-tip:hover .afc-tip-box, .afc-tip:focus .afc-tip-box { opacity: 1; visibility: visible; }
                .afc-chip-free.is-active { border-color: rgba(34,197,94,0.55); background: rgba(34,197,94,0.12); color: #86efac; }
                @media (max-width: 575px) { .afc-exambar { flex-wrap: wrap; width: 100%; } .afc-exambar .afc-picker { flex: 1 1 100%; min-width: 0; } }
                .afc-access { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin: 0 1rem 1rem; padding: 0.75rem 1rem; border: 1px solid #2a2d31; border-radius: 10px; background: #15171a; }
                .afc-access strong { display: block; color: #e5e7eb; font-size: 0.82rem; font-weight: 650; }
                .afc-access small { color: #8b9096; font-size: 0.72rem; }
                .afc-access-free { border-color: rgba(34,197,94,0.5) !important; color: #86efac !important; }
                .afc-chip-all.is-active { border-color: rgba(56,189,248,0.55); background: rgba(56,189,248,0.12); color: #7dd3fc; }
                .afc-delete:hover:not(:disabled) { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }

                .afc-body { padding: 1.1rem 1.1rem 0.9rem; }
                .afc-textarea { height: auto; min-height: 84px; padding: 0.6rem 0.8rem; line-height: 1.5; resize: vertical; }
                .afc-chips { display: flex; flex-wrap: wrap; gap: 6px; }
                .afc-chip { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 0.75rem; border: 1px solid #34383d; border-radius: 99px; background: #17191c; color: #b4b9be; font-size: 0.76rem; font-weight: 600; cursor: pointer; transition: border-color 0.15s, background 0.15s, color 0.15s; }
                .afc-chip:hover { border-color: #4a4f55; color: #fff; }
                .afc-chip.is-active { border-color: rgba(255,122,0,0.6); background: rgba(255,122,0,0.13); color: #ffb15e; }
                .afc-hint { display: flex; align-items: flex-start; gap: 7px; line-height: 1.45; }
                .afc-hint svg { flex: 0 0 auto; margin-top: 2px; color: #ff9a3c; }
                .afc-hint .afc-ok { color: #45dd75; }

                .afc-rounds { display: flex; flex-direction: column; }
                .afc-round { border-bottom: 1px solid #202326; border-left: 3px solid transparent; transition: background 0.15s; }
                .afc-round:last-child { border-bottom: 0; border-radius: 0 0 12px 12px; }
                .afc-round.is-on { border-left-color: var(--afc-tone); background: #111315; }
                .afc-round-head { display: flex; align-items: center; gap: 12px; padding: 0.85rem 1.1rem; }
                .afc-round-icon { display: grid; place-items: center; width: 36px; height: 36px; flex: 0 0 36px; border: 1px solid color-mix(in srgb, var(--afc-tone) 35%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--afc-tone) 13%, transparent); color: var(--afc-tone); font-size: 0.9rem; }
                .afc-round:not(.is-on) .afc-round-icon { filter: saturate(0.4); opacity: 0.75; }
                .afc-round-name { flex: 1; }
                .afc-round-name strong { font-size: 0.86rem; }
                .afc-round-name small { display: inline-flex; align-items: center; gap: 5px; }
                .afc-round-badges { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
                .afc-switch { padding: 0; border: 0; background: none; }
                .afc-switch .aui-toggle-track { margin-top: 0; }

                .afc-format { padding: 1rem 1.1rem; border-bottom: 1px solid #202326; }
                .afc-format > .aui-label { display: block; margin-bottom: 0.55rem; }
                .afc-format-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.65rem; }
                .afc-format-opt { position: relative; display: flex; align-items: flex-start; gap: 11px; padding: 0.8rem 2.2rem 0.8rem 0.8rem; border: 1px solid #2c3034; border-radius: 12px; background: #141618; color: inherit; text-align: left; cursor: pointer; transition: border-color 0.15s, background 0.15s; }
                .afc-format-opt:hover { border-color: #444a50; }
                .afc-format-opt.is-active { border-color: rgba(255,122,0,0.65); background: rgba(255,122,0,0.07); box-shadow: 0 0 0 2px rgba(255,122,0,0.1); }
                .afc-format-icon { display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; border-radius: 10px; background: #1d2024; color: #9aa0a6; font-size: 0.85rem; }
                .afc-format-opt.is-active .afc-format-icon { background: rgba(255,122,0,0.15); color: #ff9a3c; }
                .afc-format-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
                .afc-format-text strong { color: #f1f5f9; font-size: 0.84rem; font-weight: 700; }
                .afc-format-text small { color: #9aa0a6; font-size: 0.74rem; line-height: 1.4; }
                .afc-format-text em { margin-top: 3px; color: #6b7280; font-size: 0.7rem; font-style: normal; }
                .afc-format-opt.is-active .afc-format-text em { color: #c08a5a; }
                .afc-format-radio { position: absolute; top: 0.8rem; right: 0.8rem; display: grid; place-items: center; width: 16px; height: 16px; border: 1.5px solid #4a4f55; border-radius: 50%; color: #fff; }
                .afc-format-opt.is-active .afc-format-radio { border-color: #ff7a00; background: #ff7a00; }

                .afc-sitting { display: flex; flex-direction: column; gap: 0.8rem; padding: 1rem 1.1rem; border-bottom: 1px solid #202326; background: #101214; }
                .afc-sitting-flow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
                .afc-flow-step { display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 0.75rem 0 0.3rem; border: 1px solid color-mix(in srgb, var(--afc-tone) 40%, transparent); border-radius: 99px; background: color-mix(in srgb, var(--afc-tone) 10%, transparent); color: #e5e7eb; font-size: 0.78rem; font-weight: 650; }
                .afc-flow-step b { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--afc-tone); color: #fff; font-size: 0.72rem; }
                .afc-flow-step small { color: #9aa0a6; font-size: 0.7rem; font-weight: 600; }
                .afc-flow-arrow { color: #4b5056; font-size: 0.65rem; }
                .afc-flow-total { margin-left: auto; padding: 4px 10px; border-radius: 99px; background: #1d2024; color: #cbd0d5; font-size: 0.74rem; font-weight: 700; }
                .afc-sitting-grid { display: grid; grid-template-columns: repeat(2, minmax(190px, 260px)) auto; align-items: end; gap: 0 0.85rem; }
                .afc-sitting-grid .aui-field { margin-bottom: 0; }
                .afc-sitting-save { height: 40px; justify-self: start; }
                .afc-add-head { padding: 0.7rem 1.1rem 0; color: #6b7280; font-size: 0.66rem; font-weight: 750; letter-spacing: 0.06em; text-transform: uppercase; }
                .afc-part-letter { font-size: 0.95rem; font-weight: 800; }
                .afc-part-dot { color: #4b5056; font-style: normal; }
                .afc-order { display: flex; gap: 4px; }
                .afc-order .aui-icon-btn { width: 28px; height: 28px; }
                .afc-round-grid.is-part { grid-template-columns: repeat(3, minmax(90px, 200px)); }

                .afc-round-body { padding: 0 1.1rem 0.95rem calc(1.1rem + 48px); }
                .afc-round-grid { display: grid; grid-template-columns: repeat(3, minmax(90px, 0.6fr)) repeat(2, minmax(190px, 1fr)); gap: 0 0.85rem; }
                .afc-round-grid .aui-field { margin-bottom: 0.8rem; }
                .afc-round-grid .aui-label { font-size: 0.74rem; color: #b4b9be; }
                .afc-round-grid .aui-label svg { color: #6b7280; }
                .afc-suffix > .aui-input { padding-right: 2.6rem; }
                .afc-suffix > span { position: absolute; right: 0.8rem; color: #858a90; font-size: 0.76rem; font-weight: 600; pointer-events: none; }
                .afc-round-foot { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; padding-top: 0.8rem; border-top: 1px dashed #2a2e33; }
                .afc-round-actions { display: flex; gap: 8px; flex-wrap: wrap; }

                .afc-full-head { display: flex; align-items: center; gap: 12px; padding: 0.85rem 1.25rem; border-bottom: 1px solid #25282b; background: #111315; color: #eceef0; }
                .afc-full-head > div { flex: 1; min-width: 0; }
                .afc-full-head h3 { display: flex; align-items: center; gap: 10px; margin: 0; color: #fff; font-size: 1.05rem; font-weight: 750; }
                .afc-full-head p { margin: 2px 0 0; color: #858a90; font-size: 0.76rem; }
                .afc-full-body { background: #0a0a0a !important; padding: 1.25rem 1.5rem !important; }

                .afc-notice { padding: 0.65rem 0.85rem; border: 1px solid rgba(129,140,248,0.25); border-radius: 9px; background: rgba(129,140,248,0.07); color: #c7cbe0; font-size: 0.78rem; line-height: 1.5; margin-bottom: 1rem; }
                .afc-notice code { color: #a5b4fc; }
                .afc-result { padding: 1.25rem 0.5rem 0.5rem; text-align: center; }
                .afc-result-icon { display: inline-grid; place-items: center; width: 52px; height: 52px; margin-bottom: 0.75rem; border-radius: 15px; font-size: 1.3rem; }
                .afc-result-icon.is-ok { background: rgba(49,216,102,0.13); color: #45dd75; }
                .afc-result-icon.is-warn { background: rgba(246,170,36,0.14); color: #f4b43f; }
                .afc-result-icon.is-fail { background: rgba(251,95,103,0.13); color: #fb737a; }
                .afc-result h4 { margin: 0 0 4px; color: #fff; font-size: 1.05rem; font-weight: 750; }
                .afc-result p { margin: 0; color: #9aa0a6; font-size: 0.84rem; }
                .afc-result p b { color: #fff; }
                .afc-failed { max-height: 140px; margin-top: 1rem; overflow-y: auto; text-align: left; }
                .afc-failed div { margin-bottom: 4px; padding: 5px 10px; border: 1px solid rgba(251,95,103,0.2); border-radius: 7px; background: rgba(251,95,103,0.07); font-size: 0.75rem; }
                .afc-failed b { color: #fb737a; }
                .afc-failed span { margin-left: 8px; color: #858a90; }

                .afc-confirm { padding: 1.5rem 1.5rem 1.1rem; text-align: center; }
                .afc-confirm-icon { display: inline-grid; place-items: center; width: 48px; height: 48px; margin-bottom: 0.75rem; border: 1px solid rgba(251,95,103,0.3); border-radius: 14px; background: rgba(251,95,103,0.12); color: #fb737a; font-size: 1.05rem; }
                .afc-confirm h3 { margin: 0 0 0.4rem; color: #fff; font-size: 1.05rem; font-weight: 750; }
                .afc-confirm p { margin: 0; color: #9aa0a6; font-size: 0.82rem; line-height: 1.5; }
                .afc-confirm p b { color: #e5e7eb; }

                @media (max-width: 1199.98px) {
                    .afc-round-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                    .afc-round-grid > :nth-child(4), .afc-round-grid > :nth-child(5) { grid-column: span 1; }
                }
                @media (max-width: 767.98px) {
                    .afc-step-text small { display: none; }
                    .afc-toolbar-right { width: 100%; justify-content: flex-start; margin-left: 0; }
                }
                @media (max-width: 767.98px) {
                    .afc-format-grid.is-two { grid-template-columns: 1fr; }
                    .afc-round-issues { padding-left: 1.1rem; }
                    .afc-round-body { padding-left: 1.1rem; }
                    .afc-round-grid { grid-template-columns: 1fr 1fr; }
                    .afc-round-head { flex-wrap: wrap; }
                    .afc-round-badges { order: 4; width: 100%; justify-content: flex-start; padding-left: 48px; }
                    .afc-picker, .afc-picker-trigger { width: 100%; }
                    .afc-picker-menu { left: 0; right: auto; width: 100%; }
                    .afc-aud-row { grid-template-columns: 1fr; gap: 0.5rem; }
                    .afc-format-grid { grid-template-columns: 1fr; }
                    .afc-sitting-grid { grid-template-columns: 1fr; gap: 0.6rem; }
                    .afc-flow-total { margin-left: 0; }
                    .afc-round-grid.is-part { grid-template-columns: 1fr 1fr; }
                }
            `}</style>

            {/* ── Notify Students Modal ── */}
            <Modal show={!!notifyExam} onHide={() => !notifySending && setNotifyExam(null)} size="lg" centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
                <div className="aui-page">
                    <div className="aui-modal-head">
                        <span className="aui-heading-icon"><FaEnvelope /></span>
                        <div>
                            <h3>Notify Students</h3>
                            <p>{notifyExam?.title}</p>
                        </div>
                        <button type="button" className="aui-icon-btn" onClick={() => setNotifyExam(null)} disabled={notifySending} aria-label="Close"><FaTimes size={12} /></button>
                    </div>

                    <div className="aui-modal-body">
                        {notifyResult ? (
                            <div className="afc-result">
                                {notifyResult.sent === 0 ? (
                                    <>
                                        <span className="afc-result-icon is-fail"><FaTimesCircle /></span>
                                        <h4>Failed to send</h4>
                                        <p>No emails were delivered.</p>
                                    </>
                                ) : notifyResult.failed.length > 0 ? (
                                    <>
                                        <span className="afc-result-icon is-warn"><FaExclamationTriangle /></span>
                                        <h4>Partially sent</h4>
                                        <p>Delivered to <b>{notifyResult.sent}</b> student{notifyResult.sent !== 1 ? 's' : ''}, <b>{notifyResult.failed.length}</b> failed.</p>
                                    </>
                                ) : (
                                    <>
                                        <span className="afc-result-icon is-ok"><FaCheckCircle /></span>
                                        <h4>Emails sent</h4>
                                        <p>Delivered to <b>{notifyResult.sent}</b> student{notifyResult.sent !== 1 ? 's' : ''}.</p>
                                    </>
                                )}
                                {notifyResult.failed.length > 0 && (
                                    <div className="afc-failed">
                                        {notifyResult.failed.map((f, i) => (
                                            <div key={i}><b>{f.email}</b><span>{f.error}</span></div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                {notifyError && <div className="aui-alert"><FaExclamationTriangle /> <span>{notifyError}</span></div>}
                                <div className="afc-notice">
                                    The email goes to every student in your institute. Use <code>{'{name}'}</code> to insert each student’s name.
                                </div>
                                <div className="aui-field">
                                    <label className="aui-label" htmlFor="afc-subject">Subject</label>
                                    <input id="afc-subject" className="aui-input" value={notifySubject} onChange={(e) => setNotifySubject(e.target.value)} />
                                </div>
                                <div className="aui-field mb-0">
                                    <label className="aui-label" htmlFor="afc-message">Message</label>
                                    <textarea id="afc-message" className="aui-input afc-textarea" rows={10} value={notifyMsg} onChange={(e) => setNotifyMsg(e.target.value)} />
                                </div>
                            </>
                        )}
                    </div>

                    <div className="aui-modal-foot">
                        <button type="button" className="aui-btn" onClick={() => setNotifyExam(null)} disabled={notifySending}>
                            {notifyResult ? 'Close' : 'Cancel'}
                        </button>
                        {!notifyResult && (
                            <button type="button" className="aui-btn aui-btn-primary" onClick={handleNotifySend} disabled={notifySending}>
                                {notifySending ? <><FaSpinner className="aui-spin" style={{ color: '#fff' }} /> Sending…</> : <><FaEnvelope size={11} /> Send to All Students</>}
                            </button>
                        )}
                    </div>
                </div>
            </Modal>

            {/* ── Delete exam confirm ── */}
            <Modal show={confirmDelete} onHide={() => !loading && setConfirmDelete(false)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
                <div className="aui-page">
                    <div className="aui-modal-body afc-confirm">
                        <span className="afc-confirm-icon"><FaTrash /></span>
                        <h3>Delete this exam?</h3>
                        <p><b>{title || selectedExam?.title}</b> and its round configuration will be removed. This can’t be undone.</p>
                    </div>
                    <div className="aui-modal-foot">
                        <button type="button" className="aui-btn" onClick={() => setConfirmDelete(false)} disabled={loading}>Cancel</button>
                        <button type="button" className="aui-btn aui-btn-danger" onClick={async () => { await handleDeleteExam(); setConfirmDelete(false); }} disabled={loading}>
                            {loading ? <><FaSpinner className="aui-spin" /> Deleting…</> : <><FaTrash size={11} /> Delete Exam</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* ── Upload / Manage Questions (full screen) ── */}
            <Modal show={!!uploadRound} onHide={() => { setUploadRound(null); fetchQuestionCounts(); }} fullscreen backdrop="static">
                {uploadRound && (() => {
                    const info = roundIcons[uploadRound];
                    const RoundIcon = info.icon;
                    const isStarted = startedRoundTypes.has(uploadRound);
                    return (
                        <>
                            <div className="afc-full-head">
                                <span className="aui-heading-icon"><RoundIcon /></span>
                                <div>
                                    <h3>
                                        {uploadTitle[uploadRound]}
                                        {isStarted && <span className="aui-badge aui-badge-red"><FaLock size={8} /> View only — exam in progress</span>}
                                    </h3>
                                    <p>{title || selectedExam?.title}</p>
                                </div>
                                <button type="button" className="aui-icon-btn" onClick={() => { setUploadRound(null); fetchQuestionCounts(); }} aria-label="Close"><FaTimes size={12} /></button>
                            </div>
                            <Modal.Body className="afc-full-body">
                                {examId && (
                                    <>
                                        {uploadRound === 'mcq'     && <AdminQuizUpload defaultExamId={examId} readOnly={isStarted} />}
                                        {uploadRound === 'coding'  && <AdminCreateProblem defaultExamId={examId} readOnly={isStarted} />}
                                        {uploadRound === 'tr'      && <InterviewQuestions defaultExamId={examId} readOnly={isStarted} />}
                                        {uploadRound === 'hr'      && <HRInterviewQuestions defaultExamId={examId} readOnly={isStarted} />}
                                        {uploadRound === 'english' && <EnglishRoundConfig defaultExamId={examId} readOnly={isStarted} />}
                                    </>
                                )}
                            </Modal.Body>
                        </>
                    );
                })()}
            </Modal>

            {viewRound && (
                <QuestionListModal
                    show={!!viewRound}
                    onHide={() => { setViewRound(null); fetchQuestionCounts(); }}
                    examId={examId || ''}
                    roundType={viewRound.type}
                    roundLabel={viewRound.label}
                    readOnly={(() => {
                        const r = rounds.find(x => x.roundType === viewRound.type);
                        const start = combined ? sharedStart : r?.startDateTime;
                        return start ? new Date(start) <= new Date() : false;
                    })()}
                />
            )}
        </>
    );
}
