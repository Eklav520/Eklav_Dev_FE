import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { FaArrowLeft, FaEdit, FaExclamationTriangle, FaListUl, FaSave, FaSpinner, FaTimes, FaTrash } from "react-icons/fa";
import { useAuthContext } from "@/context/useAuthContext";
import { EmptyState, SearchInput } from "@/components/admin-ui";

/**
 * Self-interview question bank: topic-wise counts, the questions of a topic, and delete
 * (one question, the selected questions, or a whole topic), rename a topic, edit a question.
 * Backend: /admin/self-interview/{topics,questions} in app.js.
 */
type TopicRow = { topic: string; count: number };
type Question = { _id: string; question: string };
type PendingDelete =
  | { kind: "topic"; topic: string; count: number }
  | { kind: "one"; question: Question }
  | { kind: "many"; ids: string[] };
type PendingEdit =
  | { kind: "topic"; topic: string; value: string }
  | { kind: "question"; question: Question; value: string };

const QuestionBank: React.FC<{ refreshKey?: number }> = ({ refreshKey = 0 }) => {
  const baseURL = import.meta.env.VITE_API_BASE_URL;
  const { user } = useAuthContext();
  const token = user?.token;
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" }), [token]);

  const [topics, setTopics] = useState<TopicRow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [topicSearch, setTopicSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [qSearch, setQSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState<PendingEdit | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const flash = (tone: "success" | "error", text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => setNotice((n) => (n?.text === text ? null : n)), 5000);
  };

  const loadTopics = useCallback(async () => {
    if (!token) return;
    setLoadError("");
    try {
      const res = await fetch(`${baseURL}/admin/self-interview/topics`, { headers });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not load topics");
      setTopics(data.topics);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load topics");
      setTopics([]);
    }
  }, [baseURL, headers, token]);

  const loadQuestions = useCallback(async (topic: string) => {
    setQuestions(null);
    setSelected(new Set());
    try {
      const res = await fetch(`${baseURL}/admin/self-interview/questions?topic=${encodeURIComponent(topic)}`, { headers });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);
      setQuestions(data.questions);
    } catch {
      setQuestions([]);
      flash("error", "Could not load the questions of this topic.");
    }
  }, [baseURL, headers]);

  useEffect(() => { loadTopics(); }, [loadTopics, refreshKey]);
  useEffect(() => { if (open) loadQuestions(open); }, [open, loadQuestions, refreshKey]);

  const total = (topics ?? []).reduce((n, t) => n + t.count, 0);
  const visibleTopics = (topics ?? []).filter((t) => t.topic.toLowerCase().includes(topicSearch.trim().toLowerCase()));
  const visibleQuestions = (questions ?? []).filter((q) => q.question.toLowerCase().includes(qSearch.trim().toLowerCase()));
  const allVisibleSelected = visibleQuestions.length > 0 && visibleQuestions.every((q) => selected.has(q._id));

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s);
    if (allVisibleSelected) visibleQuestions.forEach((q) => n.delete(q._id));
    else visibleQuestions.forEach((q) => n.add(q._id));
    return n;
  });
  const openTopic = (topic: string) => { setOpen(topic); setQSearch(""); };

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      let res: Response;
      if (pending.kind === "topic") {
        res = await fetch(`${baseURL}/admin/self-interview/topics?topic=${encodeURIComponent(pending.topic)}`, { method: "DELETE", headers });
      } else if (pending.kind === "one") {
        res = await fetch(`${baseURL}/admin/self-interview/questions/${pending.question._id}`, { method: "DELETE", headers });
      } else {
        res = await fetch(`${baseURL}/admin/self-interview/questions/delete`, { method: "POST", headers, body: JSON.stringify({ ids: pending.ids }) });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Delete failed");
      const n = data.deleted ?? 0;
      if (pending.kind === "topic") {
        flash("success", `Deleted the topic "${pending.topic}" (${n} question${n === 1 ? "" : "s"}).`);
        if (open === pending.topic) setOpen(null);
      } else {
        flash("success", `Deleted ${n} question${n === 1 ? "" : "s"}.`);
        const gone = new Set(pending.kind === "one" ? [pending.question._id] : pending.ids);
        setQuestions((qs) => (qs ?? []).filter((q) => !gone.has(q._id)));
        setSelected((s) => new Set([...s].filter((id) => !gone.has(id))));
      }
      setPending(null);
      loadTopics();
    } catch (e) {
      flash("error", e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const startEdit = (e: PendingEdit) => { setEditError(""); setEditing(e); };
  const editTarget = editing?.kind === "topic"
    ? (topics ?? []).find((t) => t.topic.toLowerCase() === editing.value.trim().replace(/\s+/g, " ").toLowerCase() && t.topic !== editing.topic)
    : undefined;

  const saveEdit = async () => {
    if (!editing) return;
    const value = editing.value.trim().replace(/\s+/g, " ");
    if (editing.kind === "topic" ? !value : value.length < 5) {
      setEditError(editing.kind === "topic" ? "Enter the new topic name." : "Write the question (at least 5 characters).");
      return;
    }
    setSaving(true);
    setEditError("");
    try {
      if (editing.kind === "topic") {
        const res = await fetch(`${baseURL}/admin/self-interview/topics`, { method: "PATCH", headers, body: JSON.stringify({ from: editing.topic, to: value }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) throw new Error(data.message || "Could not rename the topic");
        const dupNote = data.removedDuplicates ? ` ${data.removedDuplicates} duplicate question${data.removedDuplicates === 1 ? " was" : "s were"} dropped.` : "";
        flash("success", data.merged ? `Merged "${editing.topic}" into "${value}".${dupNote}` : `Renamed "${editing.topic}" to "${value}".`);
        if (open === editing.topic) setOpen(value);
        loadTopics();
      } else {
        const res = await fetch(`${baseURL}/admin/self-interview/questions/${editing.question._id}`, { method: "PUT", headers, body: JSON.stringify({ question: value }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) throw new Error(data.message || "Could not save the question");
        setQuestions((qs) => (qs ?? []).map((q) => (q._id === editing.question._id ? { ...q, question: value } : q)));
        flash("success", "Question updated.");
      }
      setEditing(null);
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const openCount = topics?.find((t) => t.topic === open)?.count ?? questions?.length ?? 0;

  return (
    <div className="aui-card siqb">
      {notice && (
        <div className={`aui-alert ${notice.tone === "success" ? "siqb-ok" : ""}`}>
          {notice.tone === "error" && <FaExclamationTriangle />} <span>{notice.text}</span>
          <button type="button" className="aui-alert-close" onClick={() => setNotice(null)} aria-label="Dismiss"><FaTimes size={11} /></button>
        </div>
      )}

      {!open ? (
        <>
          <div className="aui-toolbar">
            <div className="aui-toolbar-title">
              <h3>Question Bank</h3>
              <p>{topics === null ? "Loading…" : <><b>{topics.length}</b> topic{topics.length === 1 ? "" : "s"} · <b>{total}</b> question{total === 1 ? "" : "s"} · click a topic to see and delete its questions</>}</p>
            </div>
            <div className="aui-toolbar-filters">
              <SearchInput value={topicSearch} onChange={setTopicSearch} placeholder="Search topic…" />
            </div>
          </div>

          {topics === null ? (
            <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading topics…</p></div>
          ) : loadError ? (
            <EmptyState icon={FaExclamationTriangle} title="Could not load the question bank" text={loadError}
              action={<button type="button" className="aui-btn" onClick={loadTopics}>Try again</button>} />
          ) : !topics.length ? (
            <EmptyState icon={FaListUl} title="No questions yet" text="Upload an Excel file above to add topics and questions." />
          ) : !visibleTopics.length ? (
            <EmptyState icon={FaListUl} title="No matching topic" text={`Nothing matches "${topicSearch}".`}
              action={<button type="button" className="aui-btn" onClick={() => setTopicSearch("")}>Clear search</button>} />
          ) : (
            <div className="siqb-grid">
              {visibleTopics.map((t) => (
                <div key={t.topic} className="siqb-topic" role="button" tabIndex={0}
                  onClick={() => openTopic(t.topic)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openTopic(t.topic); } }}>
                  <div className="siqb-topic-main">
                    <b title={t.topic}>{t.topic}</b>
                    <small>{t.count} question{t.count === 1 ? "" : "s"}</small>
                  </div>
                  <span className="siqb-count">{t.count}</span>
                  <button type="button" className="aui-icon-btn" title="Rename this topic" aria-label={`Rename topic ${t.topic}`}
                    onClick={(e) => { e.stopPropagation(); startEdit({ kind: "topic", topic: t.topic, value: t.topic }); }}>
                    <FaEdit size={11} />
                  </button>
                  <button type="button" className="aui-icon-btn siqb-del" title="Delete this topic" aria-label={`Delete topic ${t.topic}`}
                    onClick={(e) => { e.stopPropagation(); setPending({ kind: "topic", topic: t.topic, count: t.count }); }}>
                    <FaTrash size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="aui-toolbar">
            <div className="aui-toolbar-title">
              <button type="button" className="siqb-back" onClick={() => setOpen(null)}><FaArrowLeft size={10} /> All topics</button>
              <h3>{open}</h3>
              <p>{questions === null ? "Loading…" : <><b>{openCount}</b> question{openCount === 1 ? "" : "s"}{selected.size ? <> · <b>{selected.size}</b> selected</> : null}</>}</p>
            </div>
            <div className="aui-toolbar-filters">
              <SearchInput value={qSearch} onChange={setQSearch} placeholder="Search question…" />
              {selected.size > 0 && (
                <button type="button" className="aui-btn aui-btn-danger" onClick={() => setPending({ kind: "many", ids: [...selected] })}>
                  <FaTrash size={11} /> Delete selected ({selected.size})
                </button>
              )}
              <button type="button" className="aui-btn" onClick={() => startEdit({ kind: "topic", topic: open, value: open })}>
                <FaEdit size={11} /> Rename topic
              </button>
              <button type="button" className="aui-btn" onClick={() => setPending({ kind: "topic", topic: open, count: openCount })}>
                <FaTrash size={11} /> Delete topic
              </button>
            </div>
          </div>

          {questions === null ? (
            <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading questions…</p></div>
          ) : !visibleQuestions.length ? (
            <EmptyState icon={FaListUl} title={questions.length ? "No matching question" : "This topic is empty"}
              text={questions.length ? `Nothing matches "${qSearch}".` : "All its questions were deleted."} />
          ) : (
            <div className="aui-table-scroll">
              <table className="aui-table">
                <thead>
                  <tr>
                    <th style={{ width: 44 }}><input type="checkbox" className="siqb-check" checked={allVisibleSelected} onChange={toggleAll} aria-label="Select all" /></th>
                    <th style={{ width: 56 }}>#</th>
                    <th>Question</th>
                    <th style={{ width: 100, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleQuestions.map((q, i) => (
                    <tr key={q._id} className={selected.has(q._id) ? "is-selected" : ""}>
                      <td><input type="checkbox" className="siqb-check" checked={selected.has(q._id)} onChange={() => toggle(q._id)} aria-label="Select question" /></td>
                      <td className="aui-num">{i + 1}</td>
                      <td className="siqb-q">{q.question}</td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <button type="button" className="aui-icon-btn" title="Edit question" aria-label="Edit question" style={{ marginRight: 6 }}
                          onClick={() => startEdit({ kind: "question", question: q, value: q.question })}>
                          <FaEdit size={11} />
                        </button>
                        <button type="button" className="aui-icon-btn siqb-del" title="Delete question" aria-label="Delete question" onClick={() => setPending({ kind: "one", question: q })}>
                          <FaTrash size={11} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Modal show={!!pending} onHide={() => !deleting && setPending(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-head">
          <span className="siqb-head-danger"><FaTrash /></span>
          <div>
            <h3>{pending?.kind === "topic" ? "Delete this topic?" : pending?.kind === "many" ? `Delete ${pending.ids.length} questions?` : "Delete this question?"}</h3>
            <p>{pending?.kind === "topic" ? pending.topic : pending?.kind === "one" ? pending.question.question.slice(0, 90) : open}</p>
          </div>
        </div>
        <div className="aui-modal-body">
          <p className="siqb-modal-text">
            {pending?.kind === "topic"
              ? <>All <b>{pending.count}</b> question{pending.count === 1 ? "" : "s"} in this topic are removed for good, and students can no longer pick the topic.</>
              : pending?.kind === "many"
                ? "These questions are removed for good and students won't get them again."
                : "The question is removed for good and students won't get it again."}
            {" "}Interviews students already finished keep their questions and scores.
          </p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" onClick={() => setPending(null)} disabled={deleting}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete
          </button>
        </div>
      </Modal>

      <Modal show={!!editing} onHide={() => !saving && setEditing(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <form onSubmit={(e) => { e.preventDefault(); saveEdit(); }}>
          <div className="aui-modal-head">
            <span className="siqb-head-edit"><FaEdit /></span>
            <div>
              <h3>{editing?.kind === "topic" ? "Rename topic" : "Edit question"}</h3>
              <p>{editing?.kind === "topic" ? editing.topic : open}</p>
            </div>
          </div>
          <div className="aui-modal-body">
            <div className="aui-field">
              <label className="aui-label">{editing?.kind === "topic" ? "Topic name" : "Question"}</label>
              {editing?.kind === "topic" ? (
                <input className="aui-input" autoFocus maxLength={200} value={editing.value}
                  onChange={(e) => setEditing({ ...editing, value: e.target.value })} />
              ) : editing ? (
                <textarea className="aui-input" autoFocus rows={4} maxLength={2000} value={editing.value} style={{ minHeight: 120, resize: "vertical", lineHeight: 1.5 }}
                  onChange={(e) => setEditing({ ...editing, value: e.target.value })} />
              ) : null}
            </div>
            {editing?.kind === "topic" && (
              <p className="siqb-modal-text" style={{ marginTop: 10 }}>
                {editTarget
                  ? <>A topic called <b>{editTarget.topic}</b> already exists ({editTarget.count} questions). Saving <b>merges</b> the two topics; questions already in it are not duplicated.</>
                  : "All questions move to the new name. Students see the new name next time they pick a topic; finished interviews keep the old name."}
              </p>
            )}
            {editError && <div className="aui-alert" style={{ marginTop: 10 }}><FaExclamationTriangle /> <span>{editError}</span></div>}
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setEditing(null)} disabled={saving}>Cancel</button>
            <button type="submit" className="aui-btn aui-btn-primary" disabled={saving}>
              {saving ? <FaSpinner className="aui-spin" /> : <FaSave size={11} />} {editTarget ? "Merge" : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <style>{`
        .siqb { margin-top: 1.25rem; }
        .siqb .siqb-ok { border-color: rgba(69,221,117,0.35); background: rgba(69,221,117,0.08); color: #86efac; }
        .siqb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0.75rem; padding: 1rem 1.25rem 1.25rem; }
        .siqb-topic { display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 0.9rem; border: 1px solid #25282b; border-radius: 12px; background: #141618; cursor: pointer; transition: border-color .15s, background .15s; outline: none; }
        .siqb-topic:hover, .siqb-topic:focus-visible { border-color: rgba(255,122,0,0.55); background: #181a1d; }
        .siqb-topic-main { flex: 1; min-width: 0; }
        .siqb-topic-main b { display: block; overflow: hidden; color: #f1f3f5; font-size: 0.88rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
        .siqb-topic-main small { color: #8b9196; font-size: 0.72rem; }
        .siqb-count { min-width: 38px; padding: 4px 9px; border-radius: 20px; background: rgba(255,122,0,0.14); color: #ff9a3c; font-size: 0.8rem; font-weight: 800; text-align: center; }
        .siqb-del:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
        .siqb-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 4px; padding: 0; border: 0; background: none; color: #8b9196; font-size: 0.74rem; font-weight: 600; cursor: pointer; }
        .siqb-back:hover { color: #ff9a3c; }
        .siqb-check { width: 15px; height: 15px; accent-color: #ff7a00; cursor: pointer; }
        .siqb .aui-table tr.is-selected td { background: rgba(255,122,0,0.06); }
        .siqb-q { color: #e5e7eb; font-size: 0.84rem; line-height: 1.5; white-space: normal; }
        .siqb-head-danger { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: rgba(251,95,103,0.12); color: #fb737a; }
        .siqb-head-edit { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: rgba(255,122,0,0.12); color: #ff9a3c; }
        .siqb .aui-icon-btn + .aui-icon-btn { margin-left: 0; }
        .siqb-modal-text { margin: 0; color: #c4c8cc; font-size: 0.86rem; line-height: 1.55; }
      `}</style>
    </div>
  );
};

export default QuestionBank;
