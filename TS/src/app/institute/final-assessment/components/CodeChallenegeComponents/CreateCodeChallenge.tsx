import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { Modal } from "react-bootstrap";
import {
  FaCode, FaDownload, FaUpload, FaPlus, FaPen, FaTrash, FaTimes, FaLock, FaCheckCircle,
  FaExclamationTriangle, FaTimesCircle, FaSpinner, FaFlask, FaBan,
} from "react-icons/fa";
import { useAuthContext } from "@/context/useAuthContext";

type MatchType = "trimmed" | "exact" | "regex";

type TestCase = {
  input: string;
  expectedOutput: string;
  points: number;
  matchType: MatchType;
};

type TestSpec = {
  type: string;
  entry: string;
  command: string;
  timeoutSeconds: number;
  positiveTests: TestCase[];
  negativeTests: TestCase[];
};

type Challenge = {
  _id?: string;
  eventId: string; // This is the examId
  title: string;
  slug: string;
  description: string;
  timeLimitSeconds: number;
  maxScore: number;
  testSpec: TestSpec;
  visibility?: string;
  instituteId?: string;
  createdAt?: string;
  updatedAt?: string;
};

type Message = {
  type: "error" | "success";
  text: string;
};

// A problem parsed from the bulk sheet, with anything that stops it being uploaded
type BulkRow = { rowNumber: number; data: any; problems: string[] };

const emptyTest = (): TestCase => ({ input: "", expectedOutput: "", points: 1, matchType: "trimmed" });

export default function AdminCreateProblem({ defaultExamId, readOnly }: { defaultExamId?: string; readOnly?: boolean } = {}) {
  const [examId, setExamId] = useState<string>(defaultExamId || "");
  const [exams, setExams] = useState<any[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const baseURL = import.meta.env.VITE_API_BASE_URL;
  const { user } = useAuthContext();

  useEffect(() => { if (defaultExamId) { setExamId(defaultExamId); setChallenges([]); } }, [defaultExamId]);

  // Modal state
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [challengeToDelete, setChallengeToDelete] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState<string>("");
  const [slug, setSlug] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(60);
  const [maxScore, setMaxScore] = useState<number>(100);
  const [positiveTests, setPositiveTests] = useState<TestCase[]>([emptyTest()]);
  const [negativeTests, setNegativeTests] = useState<TestCase[]>([]);
  // Bulk upload state
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkAll, setBulkAll] = useState<BulkRow[]>([]);
  const [bulkUploading, setBulkUploading] = useState(false);
  const bulkFileRef = useRef<HTMLInputElement>(null);
  const bulkRows = bulkAll.filter((r) => r.problems.length === 0).map((r) => r.data);

  // Fetch exams (only needed when opened without an exam)
  useEffect(() => {
    if (defaultExamId) return;
    axios.get(`${baseURL}/api/assessment/admin/exams`, { headers: { Authorization: `Bearer ${user?.token}` } })
      .then((res) => setExams(res.data.exams || []))
      .catch(() => setExams([]));
  }, [defaultExamId]);

  // Fetch challenges when exam is selected
  useEffect(() => {
    if (examId) fetchChallenges();
  }, [examId]);

  const fetchChallenges = async () => {
    try {
      const res = await axios.get(`${baseURL}/api/code-challenges/events/${examId}/codechallenges`, {
        headers: { Authorization: `Bearer ${user?.token}` },
      });
      setChallenges(res.data.challenges || []);
    } catch (err) {
      console.error("Failed to fetch challenges", err);
      setChallenges([]);
    }
  };

  // Auto-generate slug
  useEffect(() => {
    setSlug(title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""));
  }, [title]);

  // Test case helpers
  const addPositive = () => setPositiveTests((p) => [...p, emptyTest()]);
  const removePositive = (i: number) => setPositiveTests((p) => p.filter((_, idx) => idx !== i));
  const updatePositive = (i: number, key: keyof TestCase, value: string | number) =>
    setPositiveTests((p) => p.map((t, idx) => (idx === i ? { ...t, [key]: value } : t)));
  const addNegative = () => setNegativeTests((p) => [...p, { ...emptyTest(), points: 0 }]);
  const removeNegative = (i: number) => setNegativeTests((p) => p.filter((_, idx) => idx !== i));
  const updateNegative = (i: number, key: keyof TestCase, value: string | number) =>
    setNegativeTests((p) => p.map((t, idx) => (idx === i ? { ...t, [key]: value } : t)));

  const buildTestSpec = (): TestSpec => ({
    type: "node",
    entry: "index.js",
    command: "node index.js",
    timeoutSeconds: 5,
    // Blank test rows are dropped rather than saved
    positiveTests: positiveTests.filter((t) => t.input.trim() || t.expectedOutput.trim()),
    negativeTests: negativeTests.filter((t) => t.input.trim()),
  });

  const validateForm = (): string | null => {
    if (!title.trim()) return "Give the problem a title.";
    if (!description.trim()) return "Describe the problem — students need to know what to solve.";
    const tests = positiveTests.filter((t) => t.input.trim() || t.expectedOutput.trim());
    if (tests.length === 0) return "Add at least one test case — without one the problem can’t be graded.";
    if (tests.some((t) => !t.expectedOutput.trim())) return "Every test case needs an expected output.";
    if (tests.some((t) => typeof t.points !== "number" || isNaN(t.points) || t.points <= 0)) return "Each test case needs points greater than 0.";
    return null;
  };

  const resetForm = () => {
    setTitle("");
    setSlug("");
    setDescription("");
    setTimeLimitMinutes(60);
    setMaxScore(100);
    setPositiveTests([emptyTest()]);
    setNegativeTests([]);
    setEditingChallenge(null);
    setFormError(null);
  };

  const handleOpenModal = (challenge?: Challenge) => {
    if (challenge) {
      setEditingChallenge(challenge);
      setTitle(challenge.title);
      setSlug(challenge.slug);
      setDescription(challenge.description);
      setTimeLimitMinutes(Math.floor(challenge.timeLimitSeconds / 60));
      setMaxScore(challenge.maxScore);
      setPositiveTests(challenge.testSpec?.positiveTests?.length ? challenge.testSpec.positiveTests : [emptyTest()]);
      setNegativeTests(challenge.testSpec?.negativeTests || []);
      setFormError(null);
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handleSaveChallenge = async () => {
    if (!examId) {
      setFormError("Please select an exam first.");
      return;
    }
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    const testSpec = buildTestSpec();
    const payload = {
      title: title.trim(),
      slug: slug || undefined,
      description: description.trim(),
      timeLimitSeconds: Math.max(10, Math.floor(Number(timeLimitMinutes) * 60)),
      // Score is the sum of the test points, so it always matches what can be earned
      maxScore: Math.max(1, testSpec.positiveTests.reduce((t, x) => t + (Number(x.points) || 0), 0) || Number(maxScore) || 100),
      testSpec,
    };

    setLoading(true);
    setFormError(null);
    try {
      if (editingChallenge?._id) {
        await axios.put(`${baseURL}/api/code-challenges/codechallenges/${editingChallenge._id}`, payload, {
          headers: { Authorization: `Bearer ${user?.token}` },
        });
        setMessage({ type: "success", text: `“${payload.title}” updated.` });
      } else {
        await axios.post(`${baseURL}/api/code-challenges/events/${examId}/codechallenges`, payload, {
          headers: { Authorization: `Bearer ${user?.token}` },
        });
        setMessage({ type: "success", text: `“${payload.title}” added.` });
      }
      await fetchChallenges();
      handleCloseModal();
    } catch (err: any) {
      const backendErr = err?.response?.data?.error || err.message || "Failed to save the problem";
      setFormError(backendErr.includes("coding round")
        ? "This exam has no Coding round. Add one in step 2 before adding problems."
        : backendErr);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChallenge = async () => {
    if (!challengeToDelete) return;
    try {
      await axios.delete(`${baseURL}/api/code-challenges/codechallenges/${challengeToDelete}`, {
        headers: { Authorization: `Bearer ${user?.token}` },
      });
      setMessage({ type: "success", text: "Problem deleted." });
      await fetchChallenges();
    } catch (err: any) {
      setMessage({ type: "error", text: err?.response?.data?.error || "Failed to delete the problem" });
    } finally {
      setShowDeleteModal(false);
      setChallengeToDelete(null);
    }
  };

  // Download Excel template
  const downloadTemplate = () => {
    const sectionRow = [
      "CHALLENGE INFO", "",
      "TEST CASE 1", "", "", "",
      "TEST CASE 2", "", "", "",
      "TEST CASE 3", "", "", "",
      "EDGE CASE 1", "",
      "EDGE CASE 2", "",
    ];
    const colHeaders = [
      "Title *", "Description *",
      "Input", "Expected Output", "Points", "Match Type",
      "Input", "Expected Output", "Points", "Match Type",
      "Input", "Expected Output", "Points", "Match Type",
      "Input", "Expected Output",
      "Input", "Expected Output",
    ];
    const example = [
      "Sum of Two Numbers",
      "Given two numbers a and b as separate lines, print their sum.",
      "1\n2", "3", 10, "trimmed",
      "5\n7", "12", 10, "trimmed",
      "0\n0", "0", 10, "trimmed",
      "abc\ndef", "",
      "", "",
    ];
    const ws = XLSX.utils.aoa_to_sheet([sectionRow, colHeaders, example]);
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
      { s: { r: 0, c: 2 }, e: { r: 0, c: 5 } },
      { s: { r: 0, c: 6 }, e: { r: 0, c: 9 } },
      { s: { r: 0, c: 10 }, e: { r: 0, c: 13 } },
      { s: { r: 0, c: 14 }, e: { r: 0, c: 15 } },
      { s: { r: 0, c: 16 }, e: { r: 0, c: 17 } },
    ];
    ws["!cols"] = [30, 50, 20, 20, 8, 12, 20, 20, 8, 12, 20, 20, 8, 12, 20, 20, 20, 20].map(wch => ({ wch }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Challenges");
    XLSX.writeFile(wb, "coding_challenges_template.xlsx");
  };

  // Parse uploaded Excel file
  // Row 0 = section labels, row 1 = column headers, row 2+ = data
  // sheet_to_json with range:1 uses row 1 as header; duplicate column names get _1, _2 suffixes
  const handleBulkFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = new Uint8Array(ev.target?.result as ArrayBuffer);
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: "", range: 1 });

      const str = (v: any) => String(v ?? "").trim();
      const num = (v: any, def: number) => Number(v) || def;
      const makeTest = (inp: any, exp: any, pts: any, mt: any) => ({
        input: str(inp), expectedOutput: str(exp),
        points: num(pts, 10), matchType: str(mt) || "trimmed",
      });

      const parsed: BulkRow[] = rows
        .filter((r) => Object.values(r).some((v) => str(v)))
        .map((r: any, i: number) => {
          const positive = [
            str(r["Input"]) || str(r["Expected Output"]) ? makeTest(r["Input"], r["Expected Output"], r["Points"], r["Match Type"]) : null,
            str(r["Input_1"]) || str(r["Expected Output_1"]) ? makeTest(r["Input_1"], r["Expected Output_1"], r["Points_1"], r["Match Type_1"]) : null,
            str(r["Input_2"]) || str(r["Expected Output_2"]) ? makeTest(r["Input_2"], r["Expected Output_2"], r["Points_2"], r["Match Type_2"]) : null,
          ].filter(Boolean) as any[];
          const item = {
            title: str(r["Title *"]),
            description: str(r["Description *"]),
            timeLimitMinutes: 60,
            maxScore: Math.max(1, positive.reduce((t, x) => t + (Number(x.points) || 0), 0) || 100),
            testSpec: {
              type: "node", entry: "index.js", command: "node index.js", timeoutSeconds: 5,
              positiveTests: positive,
              negativeTests: [
                str(r["Input_3"]) ? { input: str(r["Input_3"]), expectedOutput: str(r["Expected Output_3"]), points: 0, matchType: "trimmed" } : null,
                str(r["Input_4"]) ? { input: str(r["Input_4"]), expectedOutput: str(r["Expected Output_4"]), points: 0, matchType: "trimmed" } : null,
              ].filter(Boolean) as any[],
            },
          };
          const problems: string[] = [];
          if (!item.title) problems.push("No title");
          if (!item.description) problems.push("No description");
          if (!positive.length) problems.push("No test cases");
          else if (positive.some((t) => !t.expectedOutput)) problems.push("A test has no expected output");
          if (challenges.some((c) => c.title.trim().toLowerCase() === item.title.toLowerCase())) problems.push("Already in this exam");
          return { rowNumber: i + 3, data: item, problems };
        });

      setBulkAll(parsed);
      setShowBulkModal(true);
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  // Submit bulk challenges (only the rows that passed the check)
  const handleBulkSubmit = async () => {
    if (!examId || bulkRows.length === 0) return;
    setBulkUploading(true);
    try {
      await axios.post(
        `${baseURL}/api/code-challenges/events/${examId}/codechallenges/bulk`,
        { challenges: bulkRows },
        { headers: { Authorization: `Bearer ${user?.token}` } }
      );
      const skipped = bulkAll.length - bulkRows.length;
      setMessage({ type: "success", text: `${bulkRows.length} problem${bulkRows.length !== 1 ? "s" : ""} added${skipped ? ` · ${skipped} skipped` : ""}.` });
      setShowBulkModal(false);
      setBulkAll([]);
      await fetchChallenges();
    } catch (err: any) {
      const backendErr = err?.response?.data?.error || "Bulk upload failed";
      setMessage({
        type: "error",
        text: backendErr.includes("coding round")
          ? "This exam has no Coding round. Add one in step 2 before uploading problems."
          : backendErr,
      });
      setShowBulkModal(false);
    } finally {
      setBulkUploading(false);
    }
  };

  const getExamTitle = (id: string) => exams.find(e => e._id === id)?.title || "";

  const totalPoints = positiveTests.reduce((t, x) => t + (Number(x.points) || 0), 0);

  return (
    <div className="aui-page acc">
      <input ref={bulkFileRef} type="file" accept=".xlsx,.xls" style={{ display: "none" }} onChange={handleBulkFile} />

      {/* ── Header ── */}
      <div className="acc-head">
        <div>
          <h3>Coding problems</h3>
          <p>{challenges.length} added · each student gets a random problem from this list</p>
        </div>
        <div className="acc-head-actions">
          <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Template</button>
          {!readOnly && (
            <>
              <button type="button" className="aui-btn" disabled={!examId} onClick={() => bulkFileRef.current?.click()}><FaUpload size={11} /> Bulk upload</button>
              <button type="button" className="aui-btn aui-btn-primary" disabled={!examId} onClick={() => handleOpenModal()}><FaPlus size={10} /> Add problem</button>
            </>
          )}
        </div>
      </div>

      {readOnly && <div className="acc-banner is-lock"><FaLock /> Students have started this round — problems are view-only.</div>}

      {message && (
        <div className={`acc-banner ${message.type === "error" ? "is-error" : "is-ok"}`}>
          {message.type === "error" ? <FaTimesCircle /> : <FaCheckCircle />}
          <span>{message.text}</span>
          <button type="button" className="acc-banner-close" onClick={() => setMessage(null)} aria-label="Dismiss"><FaTimes size={11} /></button>
        </div>
      )}

      {!defaultExamId && (
        <div className="acc-exam">
          <label className="aui-label" htmlFor="acc-exam">Exam</label>
          <select id="acc-exam" className="aui-input" value={examId} onChange={e => { setExamId(e.target.value); setChallenges([]); }}>
            <option value="">Select an exam…</option>
            {exams.map((exam: any) => <option key={exam._id} value={exam._id}>{exam.title}</option>)}
          </select>
        </div>
      )}

      {/* ── Problem list ── */}
      {examId && (challenges.length === 0 ? (
        <div className="acc-empty">
          <span className="acc-empty-icon"><FaCode /></span>
          <strong>No coding problems yet</strong>
          <span>Add problems one at a time, or fill the template and bulk upload several at once.</span>
          {!readOnly && (
            <div className="acc-empty-actions">
              <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Template</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={() => handleOpenModal()}><FaPlus size={10} /> Add problem</button>
            </div>
          )}
        </div>
      ) : (
        <div className="acc-list">
          {challenges.map((c, idx) => {
            const tests = c.testSpec?.positiveTests?.length || 0;
            const edges = c.testSpec?.negativeTests?.length || 0;
            const points = (c.testSpec?.positiveTests || []).reduce((t, x) => t + (Number(x.points) || 0), 0);
            return (
              <div key={c._id || idx} className={`acc-item${tests === 0 ? " is-bad" : ""}`}>
                <span className="acc-item-num">{idx + 1}</span>
                <div className="acc-item-main">
                  <strong>{c.title}</strong>
                  <span className="acc-item-desc">{c.description?.split("\n")[0] || "No description"}</span>
                  <div className="acc-item-meta">
                    {tests === 0
                      ? <span className="acc-tag is-bad"><FaExclamationTriangle size={9} /> No test cases — can’t be graded</span>
                      : <span className="acc-tag is-ok"><FaFlask size={9} /> {tests} test{tests > 1 ? "s" : ""}</span>}
                    {edges > 0 && <span className="acc-tag"><FaBan size={9} /> {edges} invalid-input case{edges > 1 ? "s" : ""}</span>}
                    <span className="acc-tag">{points || c.maxScore} pts</span>
                  </div>
                </div>
                {!readOnly && (
                  <div className="acc-item-actions">
                    <button type="button" className="aui-btn aui-btn-sm" onClick={() => handleOpenModal(c)}><FaPen size={10} /> Edit</button>
                    <button type="button" className="aui-icon-btn acc-del" title="Delete problem" aria-label={`Delete ${c.title}`}
                      onClick={() => { setChallengeToDelete(c._id!); setShowDeleteModal(true); }}><FaTrash size={11} /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {/* ── Add / edit problem ── */}
      <Modal show={showModal} onHide={handleCloseModal} size="xl" centered backdrop="static" contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page acc">
          <div className="aui-modal-head">
            <span className="aui-heading-icon"><FaCode /></span>
            <div>
              <h3>{editingChallenge ? "Edit problem" : "New coding problem"}</h3>
              <p>{getExamTitle(examId) || "Students write a program; it’s run against your test cases"}</p>
            </div>
            <button type="button" className="aui-icon-btn" onClick={handleCloseModal} aria-label="Close"><FaTimes size={12} /></button>
          </div>

          <div className="aui-modal-body acc-form">
            <div className="acc-form-left">
              <div className="aui-field">
                <label className="aui-label" htmlFor="acc-title">Title</label>
                <input id="acc-title" className="aui-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sum of Two Numbers" />
              </div>
              <div className="aui-field mb-0">
                <label className="aui-label" htmlFor="acc-desc">Problem statement <span className="aui-optional">Shown to students</span></label>
                <textarea id="acc-desc" className="aui-input acc-textarea" value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder={"Describe the task, the input format and the expected output.\n\nInput: two integers a and b, one per line\nOutput: their sum"} />
              </div>
            </div>

            <div className="acc-form-right">
              <div className="acc-tests-head">
                <div>
                  <strong>Test cases</strong>
                  <span>Each must print the expected output · {totalPoints} pts in total</span>
                </div>
                <button type="button" className="aui-btn aui-btn-sm" onClick={addPositive}><FaPlus size={9} /> Add test</button>
              </div>
              {positiveTests.map((t, i) => (
                <div key={i} className="acc-test">
                  <div className="acc-test-top">
                    <span className="acc-test-label">Test {i + 1}{i < 2 && <em>shown to students as an example</em>}</span>
                    <div className="acc-test-opts">
                      <input type="number" min={1} className="aui-input acc-points" value={t.points} aria-label={`Test ${i + 1} points`} onChange={(e) => updatePositive(i, "points", Number(e.target.value))} />
                      <span className="acc-pts">pts</span>
                      <select className="aui-input acc-match" value={t.matchType} aria-label={`Test ${i + 1} match type`} onChange={(e) => updatePositive(i, "matchType", e.target.value as MatchType)}>
                        <option value="trimmed">Ignore extra spaces</option>
                        <option value="exact">Exact match</option>
                        <option value="regex">Regex</option>
                      </select>
                      {positiveTests.length > 1 && (
                        <button type="button" className="aui-icon-btn" onClick={() => removePositive(i)} aria-label={`Remove test ${i + 1}`}><FaTimes size={10} /></button>
                      )}
                    </div>
                  </div>
                  <div className="acc-test-io">
                    <textarea className="aui-input acc-mono" rows={2} value={t.input} onChange={(e) => updatePositive(i, "input", e.target.value)} placeholder="Input (stdin)" aria-label={`Test ${i + 1} input`} />
                    <span className="acc-arrow">→</span>
                    <textarea className="aui-input acc-mono" rows={2} value={t.expectedOutput} onChange={(e) => updatePositive(i, "expectedOutput", e.target.value)} placeholder="Expected output" aria-label={`Test ${i + 1} expected output`} />
                  </div>
                </div>
              ))}

              <div className="acc-tests-head is-edge">
                <div>
                  <strong>Invalid input <span className="aui-optional">optional</span></strong>
                  <span>The program shouldn’t crash on these</span>
                </div>
                <button type="button" className="aui-btn aui-btn-sm" onClick={addNegative}><FaPlus size={9} /> Add case</button>
              </div>
              {negativeTests.map((t, i) => (
                <div key={i} className="acc-test is-edge">
                  <div className="acc-test-io">
                    <textarea className="aui-input acc-mono" rows={2} value={t.input} onChange={(e) => updateNegative(i, "input", e.target.value)} placeholder="Invalid input" aria-label={`Invalid case ${i + 1} input`} />
                    <span className="acc-arrow">→</span>
                    <textarea className="aui-input acc-mono" rows={2} value={t.expectedOutput} onChange={(e) => updateNegative(i, "expectedOutput", e.target.value)} placeholder="Expected response (optional)" aria-label={`Invalid case ${i + 1} expected response`} />
                    <button type="button" className="aui-icon-btn" onClick={() => removeNegative(i)} aria-label={`Remove invalid case ${i + 1}`}><FaTimes size={10} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="aui-modal-foot">
            {formError && <span className="acc-form-error"><FaExclamationTriangle /> {formError}</span>}
            <button type="button" className="aui-btn" onClick={handleCloseModal} disabled={loading}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={handleSaveChallenge} disabled={loading}>
              {loading ? <><FaSpinner className="aui-spin" style={{ color: "#fff" }} /> Saving…</> : editingChallenge ? "Save changes" : "Add problem"}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Delete confirmation ── */}
      <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page">
          <div className="aui-modal-body acc-confirm">
            <span className="acc-confirm-icon"><FaTrash /></span>
            <h3>Delete this problem?</h3>
            <p>Students won’t get it in this exam any more. This can’t be undone.</p>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setShowDeleteModal(false)}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-danger" onClick={handleDeleteChallenge}><FaTrash size={11} /> Delete</button>
          </div>
        </div>
      </Modal>

      {/* ── Bulk upload preview ── */}
      <Modal show={showBulkModal} onHide={() => { setShowBulkModal(false); setBulkAll([]); }} size="lg" centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page acc">
          <div className="aui-modal-head">
            <span className="aui-heading-icon"><FaUpload /></span>
            <div>
              <h3>Check before uploading</h3>
              <p>{bulkAll.length} problem{bulkAll.length !== 1 ? "s" : ""} in the file · {bulkRows.length} ready{bulkAll.length - bulkRows.length ? ` · ${bulkAll.length - bulkRows.length} will be skipped` : ""}</p>
            </div>
            <button type="button" className="aui-icon-btn" onClick={() => { setShowBulkModal(false); setBulkAll([]); }} aria-label="Close"><FaTimes size={12} /></button>
          </div>
          <div className="aui-modal-body">
            {bulkAll.length === 0 ? (
              <div className="acc-empty is-small">
                <strong>No problems found in this file</strong>
                <span>Use the template: titles and test cases start on the third row.</span>
              </div>
            ) : (
              <div className="acc-bulk">
                {bulkAll.map((r) => (
                  <div key={r.rowNumber} className={`acc-bulk-row${r.problems.length ? " is-bad" : ""}`}>
                    <span className="acc-bulk-num">Row {r.rowNumber}</span>
                    <div className="acc-bulk-main">
                      <strong>{r.data.title || <em>No title</em>}</strong>
                      <span>{r.data.description || "No description"}</span>
                    </div>
                    <span className="acc-bulk-tests">{r.data.testSpec.positiveTests.length} tests</span>
                    {r.problems.length
                      ? <span className="acc-tag is-bad">{r.problems.join(" · ")}</span>
                      : <span className="acc-tag is-ok"><FaCheckCircle size={9} /> Ready</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => { setShowBulkModal(false); setBulkAll([]); }}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={handleBulkSubmit} disabled={bulkUploading || bulkRows.length === 0}>
              {bulkUploading
                ? <><FaSpinner className="aui-spin" style={{ color: "#fff" }} /> Uploading…</>
                : <><FaUpload size={11} /> Upload {bulkRows.length} problem{bulkRows.length !== 1 ? "s" : ""}</>}
            </button>
          </div>
        </div>
      </Modal>

      <style>{`
        .acc { display: flex; flex-direction: column; gap: 1rem; max-width: 1100px; margin: 0 auto; width: 100%; }
        .acc-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .acc-head h3 { margin: 0; color: #f1f5f9; font-size: 1.05rem; font-weight: 750; }
        .acc-head p { margin: 2px 0 0; color: #858a90; font-size: 0.78rem; }
        .acc-head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .acc-banner { display: flex; align-items: center; gap: 9px; padding: 0.65rem 0.9rem; border: 1px solid; border-radius: 11px; font-size: 0.82rem; }
        .acc-banner.is-ok { border-color: rgba(34,197,94,0.35); background: rgba(34,197,94,0.07); color: #86efac; }
        .acc-banner.is-error { border-color: rgba(248,113,113,0.35); background: rgba(248,113,113,0.07); color: #fca5a5; }
        .acc-banner.is-lock { border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.06); color: #fca5a5; font-weight: 600; }
        .acc-banner span { flex: 1; }
        .acc-banner-close { border: 0; background: none; color: inherit; opacity: 0.7; cursor: pointer; }
        .acc-exam { max-width: 420px; }

        .acc-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 3rem 1.5rem; border: 1.5px dashed #2c3034; border-radius: 14px; background: #0e1012; text-align: center; }
        .acc-empty.is-small { padding: 2rem 1rem; }
        .acc-empty-icon { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 6px; border-radius: 14px; background: rgba(167,139,250,0.12); color: #a78bfa; font-size: 1.2rem; }
        .acc-empty strong { color: #e5e7eb; font-size: 0.95rem; }
        .acc-empty span { max-width: 420px; color: #858a90; font-size: 0.8rem; }
        .acc-empty-actions { display: flex; gap: 8px; margin-top: 10px; }

        .acc-list { display: flex; flex-direction: column; border: 1px solid #25282b; border-radius: 14px; background: #0e1012; overflow: hidden; }
        .acc-item { display: flex; align-items: flex-start; gap: 14px; padding: 0.95rem 1.1rem; border-top: 1px solid #1d2023; }
        .acc-item:first-child { border-top: 0; }
        .acc-item.is-bad { background: rgba(248,113,113,0.04); }
        .acc-item-num { display: grid; place-items: center; width: 30px; height: 30px; flex: 0 0 30px; border-radius: 9px; background: rgba(167,139,250,0.12); color: #a78bfa; font-size: 0.8rem; font-weight: 800; }
        .acc-item-main { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 3px; }
        .acc-item-main strong { color: #f1f5f9; font-size: 0.9rem; }
        .acc-item-desc { overflow: hidden; color: #858a90; font-size: 0.78rem; text-overflow: ellipsis; white-space: nowrap; }
        .acc-item-meta { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
        .acc-item-actions { display: flex; align-items: center; gap: 6px; }
        .acc-del:hover { border-color: rgba(248,113,113,0.5) !important; color: #fca5a5 !important; }
        .acc-tag { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border: 1px solid #2c3034; border-radius: 99px; color: #a3a8ae; font-size: 0.7rem; font-weight: 650; }
        .acc-tag.is-ok { border-color: rgba(34,197,94,0.35); color: #86efac; }
        .acc-tag.is-bad { border-color: rgba(248,113,113,0.4); color: #fca5a5; }

        .acc-form { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 1.25rem; max-height: 68vh; overflow-y: auto; }
        .acc-textarea { min-height: 300px; height: auto; padding: 0.7rem 0.85rem; line-height: 1.55; resize: vertical; }
        .acc-form-right { display: flex; flex-direction: column; gap: 0.6rem; }
        .acc-tests-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; }
        .acc-tests-head.is-edge { margin-top: 0.75rem; padding-top: 0.85rem; border-top: 1px dashed #2a2e33; }
        .acc-tests-head strong { display: block; color: #e5e7eb; font-size: 0.85rem; }
        .acc-tests-head span { color: #6b7280; font-size: 0.72rem; }
        .acc-test { padding: 0.65rem 0.75rem; border: 1px solid #25282b; border-radius: 11px; background: #111315; }
        .acc-test.is-edge { border-style: dashed; }
        .acc-test-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 0.5rem; }
        .acc-test-label { color: #c4c8cd; font-size: 0.76rem; font-weight: 700; }
        .acc-test-label em { margin-left: 8px; color: #6b7280; font-size: 0.68rem; font-style: normal; font-weight: 600; }
        .acc-test-opts { display: flex; align-items: center; gap: 6px; }
        .acc-points { width: 64px; height: 30px; padding: 0 8px; font-size: 0.78rem; }
        .acc-pts { color: #6b7280; font-size: 0.72rem; }
        .acc-match { width: auto; height: 30px; padding: 0 8px; font-size: 0.76rem; }
        .acc-test-io { display: flex; align-items: stretch; gap: 8px; }
        .acc-test-io .acc-mono { flex: 1; height: auto; min-height: 56px; padding: 0.45rem 0.6rem; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 0.78rem; resize: vertical; }
        .acc-arrow { align-self: center; color: #4b5056; }
        .acc-form-error { display: inline-flex; flex: 1; align-items: center; gap: 7px; color: #fca5a5; font-size: 0.8rem; }

        .acc-confirm { padding: 1.5rem 1.5rem 1.1rem; text-align: center; }
        .acc-confirm-icon { display: inline-grid; place-items: center; width: 48px; height: 48px; margin-bottom: 0.75rem; border-radius: 14px; background: rgba(251,95,103,0.12); color: #fb737a; font-size: 1.05rem; }
        .acc-confirm h3 { margin: 0 0 0.4rem; color: #fff; font-size: 1.05rem; font-weight: 750; }
        .acc-confirm p { margin: 0; color: #9aa0a6; font-size: 0.82rem; }

        .acc-bulk { display: flex; flex-direction: column; max-height: 55vh; overflow-y: auto; border: 1px solid #25282b; border-radius: 11px; }
        .acc-bulk-row { display: flex; align-items: center; gap: 12px; padding: 0.65rem 0.85rem; border-top: 1px solid #1d2023; }
        .acc-bulk-row:first-child { border-top: 0; }
        .acc-bulk-row.is-bad { background: rgba(248,113,113,0.05); }
        .acc-bulk-num { flex: 0 0 52px; color: #6b7280; font-size: 0.72rem; }
        .acc-bulk-main { display: flex; flex: 1; min-width: 0; flex-direction: column; }
        .acc-bulk-main strong { color: #e5e7eb; font-size: 0.82rem; }
        .acc-bulk-main em { color: #fca5a5; }
        .acc-bulk-main span { overflow: hidden; color: #6b7280; font-size: 0.74rem; text-overflow: ellipsis; white-space: nowrap; }
        .acc-bulk-tests { color: #a3a8ae; font-size: 0.74rem; white-space: nowrap; }

        @media (max-width: 991.98px) {
          .acc-form { grid-template-columns: 1fr; }
          .acc-textarea { min-height: 180px; }
        }
      `}</style>
    </div>
  );
}
