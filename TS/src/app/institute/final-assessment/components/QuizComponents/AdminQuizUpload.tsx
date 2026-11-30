import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import axios from "axios";
import {
  FaFileExcel, FaUpload, FaCheckCircle, FaTimesCircle, FaDownload, FaListUl,
  FaPen, FaCode, FaLock, FaSpinner, FaExclamationTriangle, FaRedo, FaCloudUploadAlt,
} from "react-icons/fa";
import { useAuthContext } from "@/context/useAuthContext";

const baseURL = import.meta.env.VITE_API_BASE_URL || "";

type RowType = "MCQ" | "FILL" | "CODE";
type CheckedRow = {
  rowNumber: number;
  type: RowType;
  question: string;
  answer: string;          // what the row will be graded with, as a short summary
  problems: string[];
  raw: Record<string, any>;
};

const KEYS = ["A", "B", "C", "D"];

// Same keys the server reads: header names are lower-cased with spaces removed
const normalize = (row: Record<string, any>) => {
  const out: Record<string, any> = {};
  Object.keys(row || {}).forEach((k) => {
    out[k.toString().trim().toLowerCase().replace(/\s+/g, "")] = typeof row[k] === "string" ? row[k].trim() : row[k];
  });
  return out;
};
const correctKey = (val: any) => {
  if (val == null || val === "") return null;
  const s = String(val).trim().toUpperCase();
  if (KEYS.includes(s)) return s;
  const m = s.match(/([A-D])$/);
  return m ? m[1] : null;
};

// Check one sheet row with the rules the server applies on import
const checkRow = (raw: Record<string, any>, index: number): CheckedRow => {
  const r = normalize(raw);
  const rawType = String(r.questiontype || r.type || "MCQ").trim().toUpperCase();
  const type: RowType = rawType === "FILL" || rawType === "CODE" ? rawType : "MCQ";
  const question = String(r.question || r.q || "").trim();
  const problems: string[] = [];
  let answer = "";
  if (!question) problems.push("Question text is empty");
  if (rawType && !["MCQ", "FILL", "CODE"].includes(rawType)) problems.push(`Unknown type "${rawType}" — use MCQ, FILL or CODE`);

  if (type === "MCQ") {
    const options = ["option1", "option2", "option3", "option4"].map((f, i) => ({ key: KEYS[i], text: String(r[f] ?? "").trim() })).filter((o) => o.text);
    const key = correctKey(r.correctanswer ?? r.answer);
    if (options.length < 2) problems.push("Needs at least 2 options");
    if (!key) problems.push("Correct answer must be A, B, C or D");
    else if (!options.some((o) => o.key === key)) problems.push(`Answer ${key} points to an empty option`);
    const chosen = options.find((o) => o.key === key);
    answer = key ? `${key}${chosen ? ` · ${chosen.text}` : ""}` : "—";
  } else if (type === "FILL") {
    answer = String(r.correctanswer ?? r.answer ?? "").trim();
    if (!answer) problems.push("Answer is empty");
  } else {
    const tests = Array.from({ length: 5 }, (_, i) => ({ input: String(r[`testinput${i + 1}`] ?? ""), output: String(r[`expectedoutput${i + 1}`] ?? "") }))
      .filter((t) => t.input.trim() || t.output.trim());
    if (!tests.length) problems.push("Needs at least one test (testInput1 + expectedOutput1)");
    if (tests.some((t) => !t.output.trim())) problems.push("A test case has no expected output");
    answer = tests.length ? `${tests.length} test case${tests.length > 1 ? "s" : ""}` : "—";
  }
  return { rowNumber: index + 2, type, question, answer, problems, raw };
};

const TYPE_INFO: Record<RowType, { label: string; icon: any; tone: string; columns: string; example: string }> = {
  MCQ: { label: "Multiple choice", icon: FaListUl, tone: "#ff9a3c", columns: "question · option1–option4 · correctAnswer (A–D)", example: "correctAnswer: B" },
  FILL: { label: "Fill in the blank", icon: FaPen, tone: "#38bdf8", columns: "question · correctAnswer (the exact text)", example: "correctAnswer: Compilation" },
  CODE: { label: "Programming", icon: FaCode, tone: "#a78bfa", columns: "question · testInput1–5 · expectedOutput1–5", example: "testInput1: 3 5 → expectedOutput1: 8" },
};

const AdminFinalAssessmentUpload: React.FC<{ defaultExamId?: string; readOnly?: boolean }> = ({ defaultExamId, readOnly }) => {
  const { user } = useAuthContext();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [examId, setExamId] = useState(defaultExamId || "");
  const [exams, setExams] = useState<any[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<CheckedRow[]>([]);
  const [dragging, setDragging] = useState(false);
  const [showOnlyProblems, setShowOnlyProblems] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ inserted: number; duplicates: number; rejected: { row: number; error: string }[] } | null>(null);

  useEffect(() => { if (defaultExamId) setExamId(defaultExamId); }, [defaultExamId]);

  // Exam picker is only needed when this screen is opened without an exam
  useEffect(() => {
    if (defaultExamId) return;
    axios.get(`${baseURL}/api/assessment/admin/exams`, { headers: { Authorization: `Bearer ${user?.token}` } })
      .then((res) => setExams(res.data.exams || []))
      .catch(() => {});
  }, [defaultExamId]);

  const handleDownloadTemplate = () => {
    const templateRows = [
      { questionType: "MCQ", question: "What is the capital of India?", option1: "Mumbai", option2: "New Delhi", option3: "Chennai", option4: "Kolkata", correctAnswer: "B" },
      { questionType: "MCQ", question: "Which language runs in a web browser?", option1: "Java", option2: "C++", option3: "JavaScript", option4: "Python", correctAnswer: "C" },
      { questionType: "FILL", question: "The process of converting source code to machine code is called ___.", option1: "", option2: "", option3: "", option4: "", correctAnswer: "Compilation" },
      { questionType: "FILL", question: "HTML stands for ___ Markup Language.", option1: "", option2: "", option3: "", option4: "", correctAnswer: "HyperText" },
      // Tests 1–2 are shown to students as examples; 3–5 stay hidden, so an answer that only
      // prints the example outputs doesn't pass
      { questionType: "CODE", question: "Read two integers from standard input and print their sum.", testInput1: "3 5", expectedOutput1: "8", testInput2: "-2 7", expectedOutput2: "5", testInput3: "100 250", expectedOutput3: "350", testInput4: "0 0", expectedOutput4: "0" },
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Questions");
    XLSX.writeFile(wb, "quiz_template.xlsx");
  };

  // Read and check every row as soon as a file is chosen
  const takeFile = async (f: File | null) => {
    setFile(f);
    setRows([]);
    setResult(null);
    setError(null);
    setShowOnlyProblems(false);
    if (!f) return;
    if (!/\.(xlsx|xls)$/i.test(f.name)) {
      setError("Please choose an Excel file (.xlsx or .xls).");
      return;
    }
    try {
      const workbook = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" })
        .filter((r) => Object.values(r).some((v) => String(v).trim() !== ""));
      if (!data.length) {
        setError("The first sheet has no rows. Use the template’s column names in the first row.");
        return;
      }
      setRows(data.map(checkRow));
    } catch (err: any) {
      setError("Couldn’t read this file: " + (err?.message || "unknown error"));
    }
  };

  const good = rows.filter((r) => r.problems.length === 0);
  const bad = rows.filter((r) => r.problems.length > 0);
  const byType = useMemo(() => {
    const c: Record<RowType, number> = { MCQ: 0, FILL: 0, CODE: 0 };
    good.forEach((r) => { c[r.type]++; });
    return c;
  }, [rows]);
  const visible = showOnlyProblems ? bad : rows;

  // Upload only the rows that passed the check: they're written to a fresh workbook first
  const handleUpload = async () => {
    if (!examId || !good.length) return;
    setUploading(true);
    setError(null);
    try {
      const ws = XLSX.utils.json_to_sheet(good.map((r) => r.raw));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Questions");
      const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      const upload = new File([out], (file?.name || "questions.xlsx").replace(/\.xls$/i, ".xlsx"), { type });

      const presign = await axios.post(
        `${baseURL}/api/final-assessment/generate-presigned-url`,
        { fileName: upload.name, fileType: type, courseTitle: "FinalAssessment" },
        { headers: { Authorization: `Bearer ${user?.token}` } }
      );
      const { uploadUrl, fileUrl } = presign.data;
      const put = await fetch(uploadUrl, { method: "PUT", body: upload, headers: { "Content-Type": type } });
      if (!put.ok) throw new Error("The file couldn’t be uploaded to storage");

      const resp = await axios.post(
        `${baseURL}/api/final-assessment/upload-final-assessment`,
        { fileUrl, examId },
        { headers: { Authorization: `Bearer ${user?.token}` } }
      );
      const sheets: any[] = resp.data.data || [];
      setResult({
        inserted: resp.data.inserted || 0,
        duplicates: sheets.reduce((t, s) => t + (s.duplicates || 0), 0),
        rejected: sheets.flatMap((s) => s.errorRows || []),
      });
      setFile(null);
      setRows([]);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err: any) {
      const data = err?.response?.data;
      const dupes = (data?.data || []).reduce((t: number, s: any) => t + (s.duplicates || 0), 0);
      setError(dupes && dupes === good.length
        ? "All of these questions are already in this exam — nothing new to add."
        : data?.message || err?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError(null);
    setFile(null);
    setRows([]);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="aui-page aqu">
      {readOnly && (
        <div className="aqu-lock"><FaLock /> Students have started this round — new questions can’t be added.</div>
      )}

      {!defaultExamId && (
        <div className="aqu-card">
          <label className="aui-label" htmlFor="aqu-exam">Exam</label>
          <select id="aqu-exam" className="aui-input" value={examId} onChange={(e) => setExamId(e.target.value)}>
            <option value="">Select an exam…</option>
            {exams.map((exam) => <option key={exam._id} value={exam._id}>{exam.title}</option>)}
          </select>
        </div>
      )}

      {/* Result of the last upload */}
      {result && (
        <div className="aqu-result">
          <span className="aqu-result-icon"><FaCheckCircle /></span>
          <div className="aqu-result-text">
            <strong>{result.inserted} question{result.inserted === 1 ? "" : "s"} added</strong>
            <span>
              {result.duplicates > 0 && `${result.duplicates} already in this exam were skipped. `}
              {result.rejected.length > 0 && `${result.rejected.length} row${result.rejected.length > 1 ? "s were" : " was"} rejected by the server.`}
              {!result.duplicates && !result.rejected.length && "Close this window to see them in the exam."}
            </span>
            {result.rejected.length > 0 && (
              <ul className="aqu-rejected">
                {result.rejected.slice(0, 8).map((r) => <li key={r.row}>Row {r.row}: {r.error}</li>)}
              </ul>
            )}
          </div>
          <button type="button" className="aui-btn" onClick={reset}><FaRedo size={11} /> Upload another file</button>
        </div>
      )}

      {!result && (
        <>
          {/* 1 · Template */}
          <div className="aqu-card">
            <div className="aqu-step-head">
              <span className="aqu-step-num">1</span>
              <div>
                <h4>Fill in the template</h4>
                <p>One question per row. The <b>questionType</b> column says which kind it is.</p>
              </div>
              <button type="button" className="aui-btn aqu-template-btn" onClick={handleDownloadTemplate}><FaDownload size={11} /> Download template</button>
            </div>
            <div className="aqu-types">
              {(Object.keys(TYPE_INFO) as RowType[]).map((t) => {
                const info = TYPE_INFO[t];
                const Icon = info.icon;
                return (
                  <div key={t} className="aqu-type" style={{ "--aqu-tone": info.tone } as React.CSSProperties}>
                    <div className="aqu-type-head"><span className="aqu-type-icon"><Icon /></span><strong>{info.label}</strong><code>{t}</code></div>
                    <div className="aqu-type-cols">{info.columns}</div>
                    <div className="aqu-type-eg">e.g. {info.example}</div>
                  </div>
                );
              })}
            </div>
            <p className="aqu-note">Programming questions are graded by running the student’s code against your test cases. Tests 1–2 are shown to students as examples; add 1–3 more (tests 3–5) that stay hidden, so an answer that just prints the example outputs can’t pass.</p>
          </div>

          {/* 2 · File */}
          <div className="aqu-card">
            <div className="aqu-step-head">
              <span className="aqu-step-num">2</span>
              <div>
                <h4>Choose your Excel file</h4>
                <p>Every row is checked straight away — nothing is saved until you upload.</p>
              </div>
            </div>
            <label
              className={`aqu-drop${dragging ? " is-drag" : ""}${file ? " has-file" : ""}${readOnly ? " is-disabled" : ""}`}
              onDragOver={(e) => { e.preventDefault(); if (!readOnly) setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); if (!readOnly) takeFile(e.dataTransfer.files?.[0] || null); }}
            >
              <input ref={fileRef} type="file" accept=".xlsx,.xls" disabled={!!readOnly} onChange={(e) => takeFile(e.target.files?.[0] || null)} />
              {file ? (
                <>
                  <FaFileExcel className="aqu-drop-icon is-file" />
                  <strong>{file.name}</strong>
                  <span>{(file.size / 1024).toFixed(1)} KB · {rows.length} row{rows.length === 1 ? "" : "s"} · click to choose a different file</span>
                </>
              ) : (
                <>
                  <FaCloudUploadAlt className="aqu-drop-icon" />
                  <strong>Drop the Excel file here, or click to browse</strong>
                  <span>.xlsx or .xls · first sheet is read</span>
                </>
              )}
            </label>
            {error && <div className="aui-alert aqu-error"><FaTimesCircle /> <span>{error}</span></div>}
          </div>

          {/* 3 · Check & upload */}
          {rows.length > 0 && (
            <div className="aqu-card">
              <div className="aqu-step-head">
                <span className="aqu-step-num">3</span>
                <div>
                  <h4>Check and upload</h4>
                  <p>{bad.length ? "Rows that need fixing are skipped — fix them in the sheet and upload again later." : "Every row looks good."}</p>
                </div>
              </div>

              <div className="aqu-summary">
                <span className="aqu-chip is-ok"><FaCheckCircle /> {good.length} ready</span>
                {bad.length > 0 && <span className="aqu-chip is-bad"><FaExclamationTriangle /> {bad.length} need fixing</span>}
                <span className="aqu-chip-sep" />
                {(Object.keys(TYPE_INFO) as RowType[]).filter((t) => byType[t]).map((t) => (
                  <span key={t} className="aqu-chip" style={{ "--aqu-tone": TYPE_INFO[t].tone } as React.CSSProperties}>{byType[t]} {TYPE_INFO[t].label}</span>
                ))}
                {bad.length > 0 && (
                  <label className="aqu-filter">
                    <input type="checkbox" checked={showOnlyProblems} onChange={(e) => setShowOnlyProblems(e.target.checked)} /> Show only rows to fix
                  </label>
                )}
              </div>

              <div className="aqu-table-wrap">
                <table className="aqu-table">
                  <thead>
                    <tr><th>Row</th><th>Type</th><th>Question</th><th>Answer / tests</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr key={r.rowNumber} className={r.problems.length ? "is-bad" : ""}>
                        <td className="aqu-rownum">{r.rowNumber}</td>
                        <td><span className="aqu-type-tag" style={{ "--aqu-tone": TYPE_INFO[r.type].tone } as React.CSSProperties}>{TYPE_INFO[r.type].label}</span></td>
                        <td className="aqu-q">{r.question || <em>empty</em>}</td>
                        <td className="aqu-a">{r.answer}</td>
                        <td>
                          {r.problems.length
                            ? <span className="aqu-status is-bad">{r.problems.join(" · ")}</span>
                            : <span className="aqu-status is-ok"><FaCheckCircle /> Ready</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="aqu-actions">
                <button type="button" className="aui-btn" onClick={reset} disabled={uploading}>Clear</button>
                <button type="button" className="aui-btn aui-btn-primary" onClick={handleUpload} disabled={uploading || !good.length || !examId || !!readOnly}>
                  {uploading
                    ? <><FaSpinner className="aui-spin" style={{ color: "#fff" }} /> Uploading…</>
                    : <><FaUpload size={11} /> Upload {good.length} question{good.length === 1 ? "" : "s"}{bad.length ? ` (skip ${bad.length})` : ""}</>}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <style>{`
        .aqu { display: flex; flex-direction: column; gap: 1rem; max-width: 1100px; margin: 0 auto; }
        .aqu-card { padding: 1.1rem 1.25rem; border: 1px solid #25282b; border-radius: 14px; background: #0e1012; }
        .aqu-step-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 0.9rem; }
        .aqu-step-head > div { flex: 1; min-width: 0; }
        .aqu-step-head h4 { margin: 0; color: #f1f5f9; font-size: 0.95rem; font-weight: 750; }
        .aqu-step-head p { margin: 2px 0 0; color: #858a90; font-size: 0.78rem; }
        .aqu-step-head p b { color: #c4c8cd; }
        .aqu-step-num { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border-radius: 50%; background: rgba(255,122,0,0.14); color: #ff9a3c; font-size: 0.8rem; font-weight: 800; }
        .aqu-template-btn { flex-shrink: 0; }
        .aqu-types { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.65rem; }
        .aqu-type { padding: 0.75rem 0.85rem; border: 1px solid #25282b; border-radius: 11px; background: #111315; }
        .aqu-type-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
        .aqu-type-head strong { flex: 1; color: #e5e7eb; font-size: 0.82rem; }
        .aqu-type-head code { padding: 1px 6px; border-radius: 5px; background: color-mix(in srgb, var(--aqu-tone) 14%, transparent); color: var(--aqu-tone); font-size: 0.7rem; }
        .aqu-type-icon { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; background: color-mix(in srgb, var(--aqu-tone) 14%, transparent); color: var(--aqu-tone); font-size: 0.7rem; }
        .aqu-type-cols { color: #a3a8ae; font-size: 0.74rem; line-height: 1.5; }
        .aqu-type-eg { margin-top: 4px; color: #6b7280; font-size: 0.7rem; }
        .aqu-note { margin: 0.75rem 0 0; color: #6b7280; font-size: 0.74rem; }

        .aqu-drop { display: flex; flex-direction: column; align-items: center; gap: 4px; margin: 0; padding: 1.75rem 1rem; border: 1.5px dashed #34383d; border-radius: 12px; background: #111315; text-align: center; cursor: pointer; transition: border-color .15s, background .15s; }
        .aqu-drop input { display: none; }
        .aqu-drop:hover, .aqu-drop.is-drag { border-color: #ff7a00; background: rgba(255,122,0,0.05); }
        .aqu-drop.has-file { border-style: solid; border-color: rgba(34,197,94,0.4); }
        .aqu-drop.is-disabled { opacity: 0.5; cursor: not-allowed; }
        .aqu-drop strong { color: #e5e7eb; font-size: 0.88rem; }
        .aqu-drop span { color: #6b7280; font-size: 0.74rem; }
        .aqu-drop-icon { margin-bottom: 4px; color: #ff9a3c; font-size: 1.8rem; }
        .aqu-drop-icon.is-file { color: #22c55e; }
        .aqu-error { margin: 0.75rem 0 0 !important; }

        .aqu-summary { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 0.75rem; }
        .aqu-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--aqu-tone, #6b7280) 40%, transparent); border-radius: 99px; color: var(--aqu-tone, #c4c8cd); font-size: 0.74rem; font-weight: 700; }
        .aqu-chip.is-ok { --aqu-tone: #22c55e; }
        .aqu-chip.is-bad { --aqu-tone: #f87171; }
        .aqu-chip-sep { width: 1px; height: 18px; background: #2c3034; }
        .aqu-filter { display: inline-flex; align-items: center; gap: 6px; margin: 0 0 0 auto; color: #a3a8ae; font-size: 0.76rem; cursor: pointer; }

        .aqu-table-wrap { max-height: 380px; overflow: auto; border: 1px solid #25282b; border-radius: 11px; }
        .aqu-table { width: 100%; border-collapse: collapse; font-size: 0.78rem; }
        .aqu-table th { position: sticky; top: 0; z-index: 1; padding: 0.55rem 0.75rem; background: #17191b; color: #858a90; font-size: 0.66rem; font-weight: 750; letter-spacing: 0.05em; text-align: left; text-transform: uppercase; }
        .aqu-table td { padding: 0.55rem 0.75rem; border-top: 1px solid #1d2023; color: #c4c8cd; vertical-align: top; }
        .aqu-table tr.is-bad td { background: rgba(248,113,113,0.05); }
        .aqu-rownum { width: 48px; color: #6b7280 !important; }
        .aqu-q { min-width: 260px; color: #e5e7eb !important; }
        .aqu-q em { color: #f87171; }
        .aqu-a { min-width: 140px; }
        .aqu-type-tag { padding: 2px 8px; border-radius: 99px; background: color-mix(in srgb, var(--aqu-tone) 14%, transparent); color: var(--aqu-tone); font-size: 0.7rem; font-weight: 700; white-space: nowrap; }
        .aqu-status { display: inline-flex; align-items: center; gap: 5px; }
        .aqu-status.is-ok { color: #4ade80; white-space: nowrap; }
        .aqu-status.is-bad { color: #fca5a5; }
        .aqu-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 0.9rem; }

        .aqu-result { display: flex; align-items: flex-start; gap: 14px; padding: 1.1rem 1.25rem; border: 1px solid rgba(34,197,94,0.35); border-radius: 14px; background: rgba(34,197,94,0.06); }
        .aqu-result-icon { color: #22c55e; font-size: 1.5rem; }
        .aqu-result-text { display: flex; flex: 1; flex-direction: column; gap: 3px; }
        .aqu-result-text strong { color: #fff; font-size: 1rem; }
        .aqu-result-text > span { color: #a3a8ae; font-size: 0.8rem; }
        .aqu-rejected { margin: 6px 0 0; padding-left: 1.1rem; color: #fca5a5; font-size: 0.76rem; }
        .aqu-lock { display: flex; align-items: center; gap: 8px; padding: 0.7rem 1rem; border: 1px solid rgba(248,113,113,0.3); border-radius: 11px; background: rgba(248,113,113,0.07); color: #fca5a5; font-size: 0.82rem; font-weight: 600; }

        @media (max-width: 767.98px) {
          .aqu-types { grid-template-columns: 1fr; }
          .aqu-step-head { flex-wrap: wrap; }
          .aqu-filter { margin-left: 0; }
        }
      `}</style>
    </div>
  );
};

export default AdminFinalAssessmentUpload;
