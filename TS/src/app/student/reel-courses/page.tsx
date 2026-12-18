"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import ReelsModal from "./components/ReelsModal";
import {
  FaPlay, FaChevronRight, FaChevronDown, FaSearch, FaFilter,
  FaReact, FaJava, FaPython, FaDatabase, FaNodeJs,
  FaCode, FaShieldAlt, FaRobot, FaLayerGroup, FaDocker,
  FaGitAlt, FaTerminal, FaCss3, FaHtml5, FaAws,
  FaJsSquare, FaLeaf, FaFlask, FaTable,
} from "react-icons/fa";
import { BsLockFill, BsPlayCircleFill, BsTrophyFill } from "react-icons/bs";
import { VscVscode } from "react-icons/vsc";
import axios from "axios";
import { useAuthContext } from "@/context/useAuthContext";
import reelsImg from "@/assets/images/Reels.png";

const ORANGE = "#ff6b00";

// Reads the same --dash-* CSS vars StudentLayout sets for dark mode
// (light-mode values as fallback), so this page re-themes with the portal.
const PAGE_BG     = 'var(--dash-page-bg, #ffffff)';
const CARD_BG     = 'var(--dash-card-bg, #ffffff)';
const PAGE_BORDER = 'var(--dash-border, #e2e8f0)';
const PAGE_TEXT   = 'var(--dash-text, #0f172a)';
const PAGE_GRAY   = 'var(--dash-gray, #64748b)';

/* ── keyword → icon + card background gradient ── */
const COURSE_META = [
  { keys: ["react"],              Icon: FaReact,       color: "#61dafb", bg: "linear-gradient(160deg,#0c3d54,#061d2b)" },
  { keys: ["javascript","js"],    Icon: FaJsSquare,    color: "#f7df1e", bg: "linear-gradient(160deg,#2a1f00,#0d0a00)" },
  { keys: ["node"],               Icon: FaNodeJs,      color: "#68a063", bg: "linear-gradient(160deg,#0d2e0b,#040f04)" },
  { keys: ["python"],             Icon: FaPython,      color: "#4ec9b0", bg: "linear-gradient(160deg,#04312a,#01100d)" },
  { keys: ["sql","mysql"],        Icon: FaDatabase,    color: "#c084fc", bg: "linear-gradient(160deg,#1e0a40,#0a0320)" },
  { keys: ["html"],               Icon: FaHtml5,       color: "#e96228", bg: "linear-gradient(160deg,#3d1100,#150600)" },
  { keys: ["css"],                Icon: FaCss3,        color: "#38bdf8", bg: "linear-gradient(160deg,#0a2a40,#040f1a)" },
  { keys: ["git"],                Icon: FaGitAlt,      color: "#f05032", bg: "linear-gradient(160deg,#3d0f0a,#150503)" },
  { keys: ["docker"],             Icon: FaDocker,      color: "#2496ed", bg: "linear-gradient(160deg,#051f40,#010c1a)" },
  { keys: ["api"],                Icon: FaTerminal,    color: "#a3e635", bg: "linear-gradient(160deg,#1a2e04,#090f01)" },
  { keys: ["deep learning","deep"],Icon: FaRobot,      color: "#f472b6", bg: "linear-gradient(160deg,#3d0a26,#15030e)" },
  { keys: ["spring boot"],        Icon: FaLeaf,        color: "#6db33f", bg: "linear-gradient(160deg,#0e2d0a,#040f04)" },
  { keys: ["java"],               Icon: FaJava,        color: "#f97316", bg: "linear-gradient(160deg,#2d1000,#0f0600)" },
  { keys: ["dsa","data str"],     Icon: FaCode,        color: "#a78bfa", bg: "linear-gradient(160deg,#160d3b,#060315)" },
  { keys: ["vscode","vs code"],   Icon: VscVscode,     color: "#0098ff", bg: "linear-gradient(160deg,#00213d,#000d1a)" },
  { keys: ["mongo"],              Icon: FaDatabase,    color: "#47a248", bg: "linear-gradient(160deg,#0d2e0b,#040f04)" },
  { keys: ["flask"],              Icon: FaFlask,       color: "#ffffff", bg: "linear-gradient(160deg,#1a1a2e,#09090f)" },
  { keys: ["postman"],            Icon: FaTerminal,    color: "#ff6c37", bg: "linear-gradient(160deg,#3d1800,#150900)" },
  { keys: ["typescript","ts"],    Icon: FaCode,        color: "#3178c6", bg: "linear-gradient(160deg,#061a36,#020a15)" },
  { keys: ["aws","s3"],           Icon: FaAws,         color: "#ff9900", bg: "linear-gradient(160deg,#2d1f00,#0f0a00)" },
  { keys: ["pandas"],             Icon: FaTable,       color: "#7c3aed", bg: "linear-gradient(160deg,#05012e,#020015)" },
  { keys: ["chatgpt","openai","gpt"], Icon: FaRobot,   color: "#10a37f", bg: "linear-gradient(160deg,#012b22,#000f0c)" },
  { keys: ["interview"],          Icon: FaLayerGroup,  color: "#34d399", bg: "linear-gradient(160deg,#043d22,#01150b)" },
  { keys: ["ai","ml","machine"],  Icon: FaRobot,       color: "#c084fc", bg: "linear-gradient(160deg,#220a40,#0a0320)" },
  { keys: ["cyber","security"],   Icon: FaShieldAlt,   color: "#f87171", bg: "linear-gradient(160deg,#3d0808,#150303)" },
  { keys: ["database","db"],      Icon: FaDatabase,    color: "#06b6d4", bg: "linear-gradient(160deg,#042030,#010c12)" },
];

function getMeta(name: string, idx: number) {
  const lower = name.toLowerCase();
  for (const m of COURSE_META) {
    if (m.keys.some(k => lower.includes(k))) return m;
  }
  const fb = [
    { Icon: FaCode,      color: "#f59e0b", bg: "linear-gradient(160deg,#2d1500,#0f0800)" },
    { Icon: FaDatabase,  color: "#06b6d4", bg: "linear-gradient(160deg,#042030,#010c12)" },
    { Icon: FaLayerGroup,color: "#a78bfa", bg: "linear-gradient(160deg,#160d3b,#060315)" },
  ];
  return { ...fb[idx % fb.length], keys: [] };
}

/* ══ Reel topic card ══ */
function ReelCard({ section, idx, isLocked, onClick }: {
  section: any; idx: number; isLocked: boolean; onClick: () => void;
}) {
  const m = getMeta(section.courseName, idx);
  const Icon = m.Icon;
  const soon = section.reelCount === 0;
  const clickable = !isLocked && !soon;

  return (
    <button
      type="button"
      className={`rc-card${soon ? " is-soon" : ""}${isLocked ? " is-locked" : ""}`}
      onClick={clickable ? onClick : undefined}
      disabled={!clickable}
      style={{ background: m.bg, ["--c" as string]: m.color } as CSSProperties}
      title={soon ? "Coming soon" : isLocked ? "Unlock Tech Bytes to watch" : `Watch ${section.courseName}`}
    >
      <span className="rc-card-grid" />
      <span className="rc-card-top">
        <span className="rc-chip">{soon ? "Coming soon" : `${section.reelCount} reels`}</span>
        {isLocked && !soon && <span className="rc-lock"><BsLockFill size={10} /></span>}
      </span>
      <span className="rc-card-ic"><Icon /></span>
      <span className="rc-card-foot">
        <span className="rc-card-name">{section.courseName}</span>
        <span className="rc-card-cta">
          {soon ? "New reels on the way" : isLocked ? <><BsLockFill size={9} /> Unlock to watch</> : <>Watch now <FaChevronRight size={9} /></>}
        </span>
      </span>
      {clickable && <span className="rc-play"><FaPlay size={13} /></span>}
    </button>
  );
}

type ModulePlan = "6months" | "12months";

/* ══════════════════ PAGE ══════════════════ */
export default function ReelCoursesPage() {
  const [isReelsOpen, setIsReelsOpen]       = useState(false);
  const [selectedReelId, setSelectedReelId] = useState<string>();
  const [activeCategory, setActiveCategory] = useState("All");
  const [loading, setLoading]               = useState(true);
  const [sections, setSections]             = useState<any[]>([]);
  const [search, setSearch]                 = useState("");
  const [show, setShow]                     = useState<"all" | "available" | "soon">("all");
  const [openMenu, setOpenMenu]             = useState<"more" | "filter" | null>(null);
  const moreRef   = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  // Close the More / Filter menus on an outside click
  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!moreRef.current?.contains(t) && !filterRef.current?.contains(t)) setOpenMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [openMenu]);

  const { user } = useAuthContext();
  const token    = user?.token;
  const baseURL  = import.meta.env.VITE_API_BASE_URL;

  // Full access (status === 'approved') OR a standalone "reels" module
  // purchase unlocks playback — no free trial, fully locked otherwise.
  // Server-enforced in GET /api/studentSideReels/:courseId.
  const [moduleInfo, setModuleInfo] = useState<{ fullAccess: boolean; active: boolean; plans: Record<ModulePlan, number>; label: string; endDate?: string | null } | null>(null);
  const [buyingPlan, setBuyingPlan] = useState<ModulePlan | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<ModulePlan>("12months");
  const [buyError, setBuyError] = useState<string | null>(null);

  const fetchModuleAccess = () => {
    if (!token) return;
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        if (!data.success) return;
        const mod = data.modules?.reels;
        setModuleInfo({
          fullAccess: !!data.fullAccess,
          active: !!mod?.active,
          plans: { "6months": mod?.plans?.["6months"] ?? 19900, "12months": mod?.plans?.["12months"] ?? 34900 },
          label: mod?.label ?? "Tech Bytes Reels",
          endDate: mod?.endDate ?? null,
        });
      })
      .catch(() => {});
  };
  useEffect(fetchModuleAccess, [token, baseURL]);

  const hasAccess = moduleInfo ? (moduleInfo.fullAccess || moduleInfo.active) : user?.status?.toLowerCase() === "approved";
  const modulePurchased = !!moduleInfo?.active && !moduleInfo?.fullAccess;

  const buyModule = (plan: ModulePlan) => {
    if (!token || buyingPlan) return;
    setBuyingPlan(plan);
    setBuyError(null);
    fetch(`${baseURL}/api/student/module-access/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey: "reels", plan }),
    })
      .then(r => r.json())
      .then(order => {
        if (!order.success) throw new Error(order.message || "Failed to start payment");
        const options = {
          key: order.key,
          amount: order.amount,
          currency: order.currency,
          name: "Eklav",
          description: order.moduleLabel,
          order_id: order.orderId,
          prefill: { name: (user as any)?.fullName || "", email: user?.email || "" },
          theme: { color: ORANGE },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch(`${baseURL}/api/student/module-access/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...response, moduleKey: "reels", plan }),
              });
              const verifyData = await verifyRes.json();
              if (!verifyData.success) throw new Error(verifyData.message || "Payment verification failed");
              fetchModuleAccess();
            } catch (e: any) {
              setBuyError(e.message || "Payment verification failed. Contact support.");
            } finally {
              setBuyingPlan(null);
            }
          },
          modal: { ondismiss: () => setBuyingPlan(null) },
        };
        const razorpay = new (window as any).Razorpay(options);
        razorpay.on("payment.failed", (response: any) => {
          setBuyError(`Payment failed: ${response.error?.description || "Unknown error"}`);
          setBuyingPlan(null);
        });
        razorpay.open();
      })
      .catch(e => { setBuyError(e.message || "Failed to start payment"); setBuyingPlan(null); });
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${baseURL}/api/studentSideReels/sections`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setSections(res.data.sections || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const isLocked      = (_s: any) => !hasAccess;
  const active        = sections.filter(s => s.reelCount > 0);
  const categories    = ["All", ...active.map(s => s.courseName)];

  // Only the first few categories show as pills; the rest go in a "More" dropdown
  const PILL_COUNT    = 5;
  const pillCats      = categories.slice(0, PILL_COUNT);
  const moreCats      = categories.slice(PILL_COUNT);
  const moreActive    = moreCats.includes(activeCategory);

  const q = search.trim().toLowerCase();
  const displayed = sections
    .filter(s => activeCategory === "All" || s.courseName === activeCategory)
    .filter(s => !q || String(s.courseName || "").toLowerCase().includes(q))
    .filter(s => show === "all" || (show === "available" ? s.reelCount > 0 : s.reelCount === 0));

  const openReels = (id?: string) => {
    if (!hasAccess) return;
    setSelectedReelId(id);
    setIsReelsOpen(true);
  };

  const totalReels = active.reduce((n, sec) => n + (sec.reelCount || 0), 0);
  const price6 = (moduleInfo?.plans?.["6months"] ?? 19900) / 100;
  const price12 = (moduleInfo?.plans?.["12months"] ?? 34900) / 100;
  const betterValue = price12 / 12 < price6 / 6;
  const validUntil = moduleInfo?.endDate ? new Date(moduleInfo.endDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";

  return (
    <div className="rc-page">
      {buyError && <div className="rc-err">{buyError}</div>}

      {/* ── Hero ── */}
      <section className="rc-hero">
        <span className="rc-hero-bg" />
        <div className="rc-hero-txt">
          <div className="rc-eyebrow-row">
            <span className="rc-eyebrow"><BsPlayCircleFill size={11} /> Tech Bytes</span>
            {!hasAccess && <span className="rc-badge rc-badge-lock"><BsLockFill size={9} /> Premium module</span>}
            {modulePurchased && <span className="rc-badge rc-badge-ok"><BsTrophyFill size={9} /> Unlocked{validUntil ? ` · valid until ${validUntil}` : ""}</span>}
          </div>
          <h1>Big concepts. <em>Bite-sized</em> learning.</h1>
          <p>Short, focused tech reels to upgrade your skills — one concept at a time.</p>
          {!loading && (
            <div className="rc-stats">
              <span><b>{active.length}</b> topics</span>
              <span><b>{totalReels}</b> reels</span>
              {sections.length > active.length && <span><b>{sections.length - active.length}</b> coming soon</span>}
            </div>
          )}

          <div className="rc-cta-row">
            {hasAccess ? (
              <button className="rc-btn" onClick={() => openReels(active[0]?._id)} disabled={!active.length}>
                <FaPlay size={11} /> Start watching
              </button>
            ) : (
              <div className="rc-buy">
                <div className="rc-plans" role="radiogroup" aria-label="Choose a plan">
                  {(["6months", "12months"] as ModulePlan[]).map(plan => {
                    const on = selectedPlan === plan;
                    return (
                      <button key={plan} role="radio" aria-checked={on} className={`rc-plan${on ? " on" : ""}`} onClick={() => setSelectedPlan(plan)}>
                        {plan === "12months" && betterValue && <span className="rc-best">Best value</span>}
                        <small>{plan === "6months" ? "6 months" : "12 months"}</small>
                        <b>₹{plan === "6months" ? price6 : price12}</b>
                      </button>
                    );
                  })}
                </div>
                <button className="rc-btn" onClick={() => buyModule(selectedPlan)} disabled={!!buyingPlan || !moduleInfo}>
                  {buyingPlan ? "Processing…" : <><BsLockFill size={11} /> Unlock now</>}
                </button>
              </div>
            )}
          </div>
        </div>
        <img className="rc-hero-art" src={reelsImg} alt="" />
      </section>

      {/* ── Toolbar: category pills (first few, rest in "More") + search + filter ── */}
      <div className="rc-toolbar">
        <div className="rc-pills">
          {pillCats.map(cat => (
            <button key={cat} className={`rc-pill${activeCategory === cat ? " on" : ""}`} onClick={() => setActiveCategory(cat)}>{cat}</button>
          ))}
          {moreCats.length > 0 && (
            <div ref={moreRef} style={{ position: "relative" }}>
              <button className={`rc-pill${moreActive ? " on" : ""}`} onClick={() => setOpenMenu(openMenu === "more" ? null : "more")}>
                {moreActive ? activeCategory : `More (${moreCats.length})`} <FaChevronDown style={{ fontSize: 9 }} />
              </button>
              {openMenu === "more" && (
                <div className="rc-menu" style={{ left: 0 }}>
                  {moreCats.map(cat => (
                    <button key={cat} className={activeCategory === cat ? "on" : ""} onClick={() => { setActiveCategory(cat); setOpenMenu(null); }}>{cat}</button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="rc-tools">
          <label className="rc-search">
            <FaSearch style={{ color: PAGE_GRAY, fontSize: 13, flexShrink: 0 }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search topics, technology…" />
          </label>
          <div ref={filterRef} style={{ position: "relative" }}>
            <button className={`rc-filter${show !== "all" ? " on" : ""}`} onClick={() => setOpenMenu(openMenu === "filter" ? null : "filter")} title="Filter reels" aria-label="Filter reels">
              <FaFilter style={{ fontSize: 13 }} />
            </button>
            {openMenu === "filter" && (
              <div className="rc-menu" style={{ right: 0 }}>
                {([["all", "All topics"], ["available", "Available now"], ["soon", "Coming soon"]] as const).map(([v, label]) => (
                  <button key={v} className={show === v ? "on" : ""} onClick={() => { setShow(v); setOpenMenu(null); }}>{label}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Section title ── */}
      <div className="rc-head">
        <h2>{activeCategory === "All" ? "All topics" : activeCategory}</h2>
        {!loading && <span>{displayed.length} {displayed.length === 1 ? "topic" : "topics"}{show !== "all" ? ` · ${show === "available" ? "available now" : "coming soon"}` : ""}</span>}
      </div>

      {loading ? (
        <div className="rc-grid">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="rc-skel" />)}
        </div>
      ) : displayed.length === 0 ? (
        <div className="rc-empty">
          <FaSearch size={20} />
          <b>No topics found</b>
          <span>{q ? `Nothing matches “${search.trim()}”.` : "No reels in this category yet."}</span>
          {(q || activeCategory !== "All" || show !== "all") && (
            <button onClick={() => { setSearch(""); setActiveCategory("All"); setShow("all"); }}>Clear filters</button>
          )}
        </div>
      ) : (
        <div className="rc-grid">
          {displayed.map((sec, i) => (
            <ReelCard key={sec._id} section={sec} idx={i} isLocked={isLocked(sec)} onClick={() => openReels(sec._id)} />
          ))}
        </div>
      )}

      <ReelsModal isOpen={isReelsOpen} onClose={() => setIsReelsOpen(false)} sectionId={selectedReelId} />

      <style>{`
        .rc-page { min-height: 100vh; background: ${PAGE_BG}; color: ${PAGE_TEXT}; padding: 20px 22px 40px; }
        .rc-err { background: #fef2f2; border: 1px solid #fecaca; color: #dc2626; border-radius: 10px; padding: 10px 16px; font-size: 12.5px; margin-bottom: 12px; }

        .rc-hero { position: relative; overflow: hidden; border-radius: 20px; padding: 30px 34px; min-height: 270px; display: flex; align-items: center; margin-bottom: 22px; color: #fff;
          background: radial-gradient(460px 280px at 82% 60%, rgba(255,107,0,.35), transparent 70%), linear-gradient(120deg, #0f172a 0%, #1e293b 60%, #3b1d0b 100%); box-shadow: 0 18px 40px -24px rgba(15,23,42,.8); }
        .rc-hero-bg { position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.07) 1px, transparent 1px); background-size: 22px 22px; mask-image: linear-gradient(90deg, transparent 25%, #000 80%); pointer-events: none; }
        .rc-hero-txt { position: relative; z-index: 1; max-width: 600px; }
        .rc-eyebrow-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
        .rc-eyebrow { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #fdba74; background: rgba(255,107,0,.14); border: 1px solid rgba(255,107,0,.35); border-radius: 999px; padding: 5px 12px; }
        .rc-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; border-radius: 999px; padding: 4px 10px; }
        .rc-badge-lock { color: #fde68a; background: rgba(250,204,21,.12); border: 1px solid rgba(250,204,21,.35); }
        .rc-badge-ok { color: #bbf7d0; background: rgba(34,197,94,.14); border: 1px solid rgba(34,197,94,.4); }
        .rc-hero h1 { margin: 0 0 8px; font-size: 32px; font-weight: 900; line-height: 1.15; color: #fff; }
        .rc-hero h1 em { font-style: normal; color: #ff8a3d; }
        .rc-hero p { margin: 0; font-size: 14px; line-height: 1.6; color: #cbd5e1; }
        .rc-stats { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; }
        .rc-stats span { font-size: 12.5px; color: #cbd5e1; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); border-radius: 999px; padding: 5px 12px; }
        .rc-stats b { color: #fff; font-weight: 800; margin-right: 3px; }
        .rc-cta-row { margin-top: 20px; }
        .rc-btn { display: inline-flex; align-items: center; gap: 8px; border: 0; border-radius: 12px; background: ${ORANGE}; color: #fff; font-size: 13.5px; font-weight: 800; padding: 12px 24px; cursor: pointer; box-shadow: 0 10px 22px -10px ${ORANGE}; transition: transform .15s, box-shadow .15s; white-space: nowrap; }
        .rc-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 14px 26px -10px ${ORANGE}; }
        .rc-btn:disabled { opacity: .6; cursor: not-allowed; }
        .rc-buy { display: inline-flex; align-items: center; gap: 10px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.14); border-radius: 16px; padding: 6px; flex-wrap: wrap; }
        .rc-plans { display: flex; gap: 6px; }
        .rc-plan { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 1px; min-width: 100px; padding: 8px 14px; border-radius: 11px; border: 1.5px solid transparent; background: transparent; color: #fff; cursor: pointer; text-align: left; }
        .rc-plan:hover { background: rgba(255,255,255,.06); }
        .rc-plan.on { border-color: ${ORANGE}; background: rgba(255,107,0,.14); }
        .rc-plan small { font-size: 11px; font-weight: 700; color: #94a3b8; }
        .rc-plan.on small { color: #fdba74; }
        .rc-plan b { font-size: 17px; font-weight: 900; color: #fff; }
        .rc-best { position: absolute; top: -9px; right: 8px; background: #16a34a; color: #fff; font-size: 9px; font-weight: 800; letter-spacing: .03em; border-radius: 999px; padding: 2px 7px; text-transform: uppercase; }
        .rc-hero-art { position: absolute; right: 36px; top: 50%; transform: translateY(-50%); height: 286px; max-width: 44%; object-fit: contain; object-position: right center; z-index: 1; filter: drop-shadow(0 16px 24px rgba(0,0,0,.5)); }

        .rc-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; flex-wrap: wrap; }
        .rc-pills { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
        .rc-pill { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border-radius: 999px; border: 1px solid ${PAGE_BORDER}; background: ${CARD_BG}; color: ${PAGE_TEXT}; font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: border-color .15s, color .15s; }
        .rc-pill:hover { border-color: ${ORANGE}; color: ${ORANGE}; }
        .rc-pill.on { background: ${ORANGE}; border-color: ${ORANGE}; color: #fff; font-weight: 700; box-shadow: 0 6px 14px -8px ${ORANGE}; }
        .rc-tools { display: flex; align-items: center; gap: 10px; margin-left: auto; }
        .rc-search { width: 280px; margin: 0; background: ${CARD_BG}; border-radius: 12px; border: 1px solid ${PAGE_BORDER}; display: flex; align-items: center; gap: 8px; padding: 0 14px; height: 40px; cursor: text; }
        .rc-search:focus-within { border-color: ${ORANGE}; box-shadow: 0 0 0 3px rgba(255,107,0,.12); }
        .rc-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 13px; color: ${PAGE_TEXT}; }
        .rc-search input::placeholder { color: ${PAGE_GRAY}; }
        .rc-filter { width: 40px; height: 40px; border-radius: 12px; background: ${CARD_BG}; border: 1px solid ${PAGE_BORDER}; color: ${PAGE_GRAY}; display: flex; align-items: center; justify-content: center; cursor: pointer; }
        .rc-filter.on { border-color: ${ORANGE}; color: ${ORANGE}; }
        .rc-menu { position: absolute; top: calc(100% + 6px); z-index: 30; min-width: 190px; max-height: 300px; overflow-y: auto; background: ${CARD_BG}; border: 1px solid ${PAGE_BORDER}; border-radius: 12px; box-shadow: 0 12px 28px rgba(15,23,42,.14); padding: 6px; }
        .rc-menu button { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: ${PAGE_TEXT}; font-size: 12.5px; padding: 8px 12px; border-radius: 8px; cursor: pointer; white-space: nowrap; }
        .rc-menu button:hover { background: rgba(255,107,0,.08); }
        .rc-menu button.on { background: rgba(255,107,0,.12); color: ${ORANGE}; font-weight: 700; }

        .rc-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 14px; }
        .rc-head h2 { margin: 0; font-size: 17px; font-weight: 800; color: ${PAGE_TEXT}; }
        .rc-head span { font-size: 12.5px; color: ${PAGE_GRAY}; }

        .rc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 16px; }
        .rc-card { position: relative; overflow: hidden; aspect-ratio: 4 / 5; border-radius: 18px; border: 1px solid rgba(255,255,255,.08); padding: 14px; display: flex; flex-direction: column; text-align: left; color: #fff; cursor: pointer; font: inherit;
          box-shadow: 0 10px 24px -16px rgba(15,23,42,.7); transition: transform .2s ease, box-shadow .2s ease; }
        .rc-card:disabled { cursor: default; }
        .rc-card:not(:disabled):hover { transform: translateY(-4px); box-shadow: 0 18px 34px -16px var(--c); }
        .rc-card-grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px); background-size: 24px 24px; mask-image: radial-gradient(circle at 50% 42%, #000 20%, transparent 70%); pointer-events: none; }
        .rc-card::after { content: ''; position: absolute; left: 50%; top: 42%; width: 150px; height: 150px; transform: translate(-50%,-50%); border-radius: 50%; background: var(--c); opacity: .18; filter: blur(40px); pointer-events: none; }
        .rc-card-top { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; }
        .rc-chip { font-size: 10.5px; font-weight: 800; color: var(--c); background: rgba(0,0,0,.35); border: 1px solid color-mix(in srgb, var(--c) 45%, transparent); border-radius: 999px; padding: 3px 9px; }
        .rc-lock { width: 24px; height: 24px; border-radius: 50%; background: rgba(0,0,0,.5); border: 1px solid rgba(255,255,255,.15); color: #e2e8f0; display: flex; align-items: center; justify-content: center; }
        .rc-card-ic { position: relative; z-index: 1; flex: 1; display: flex; align-items: center; justify-content: center; }
        .rc-card-ic svg { font-size: 58px; color: var(--c); filter: drop-shadow(0 0 22px color-mix(in srgb, var(--c) 60%, transparent)); transition: transform .25s ease; }
        .rc-card:not(:disabled):hover .rc-card-ic svg { transform: scale(1.08); }
        .rc-card-foot { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 4px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,.08); }
        .rc-card-name { font-size: 14.5px; font-weight: 800; line-height: 1.3; color: #fff; }
        .rc-card-cta { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; color: #94a3b8; }
        .rc-card:not(:disabled) .rc-card-cta { color: var(--c); }
        .rc-play { position: absolute; z-index: 2; right: 14px; bottom: 14px; width: 38px; height: 38px; border-radius: 50%; background: ${ORANGE}; color: #fff; display: flex; align-items: center; justify-content: center; padding-left: 3px; box-shadow: 0 8px 18px -6px ${ORANGE}; opacity: 0; transform: translateY(6px); transition: opacity .2s, transform .2s; }
        .rc-card:hover .rc-play, .rc-card:focus-visible .rc-play { opacity: 1; transform: none; }
        .rc-card.is-locked .rc-card-ic svg { opacity: .55; }
        .rc-card.is-soon { filter: grayscale(.85); opacity: .7; }
        .rc-card:focus-visible { outline: 3px solid ${ORANGE}; outline-offset: 2px; }

        .rc-skel { aspect-ratio: 4 / 5; border-radius: 18px; background: linear-gradient(100deg, #e9edf3 40%, #f5f7fa 50%, #e9edf3 60%) 0 0 / 200% 100%; animation: rcShine 1.2s linear infinite; }
        @keyframes rcShine { to { background-position: -200% 0; } }
        .rc-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 54px 20px; border: 1px dashed ${PAGE_BORDER}; border-radius: 18px; color: ${PAGE_GRAY}; font-size: 13px; }
        .rc-empty b { color: ${PAGE_TEXT}; font-size: 15px; }
        .rc-empty button { margin-top: 8px; border: 1px solid ${ORANGE}; background: transparent; color: ${ORANGE}; font-weight: 700; font-size: 12.5px; border-radius: 10px; padding: 7px 16px; cursor: pointer; }

        @media (max-width: 1100px) { .rc-hero-art { opacity: .35; max-width: 60%; } }
        @media (max-width: 767.98px) { .rc-page { padding: 16px 14px 32px; } .rc-hero { padding: 24px 20px; } .rc-hero h1 { font-size: 26px; } .rc-hero-art { display: none; } .rc-tools { width: 100%; } .rc-search { flex: 1; width: auto; } .rc-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; } }
      `}</style>
    </div>
  );
}
