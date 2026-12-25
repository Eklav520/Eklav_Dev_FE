import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { booksList } from "./data/booksList"
import { coreBranches, coreBookKey } from "./data/core/coreBooks"
import {
  FaSearch, FaFilter, FaBookOpen, FaArrowRight, FaStar, FaClock, FaBrain, FaChevronDown,
  FaLaptopCode, FaMicrochip, FaBolt, FaCogs, FaHardHat, FaBook,
} from "react-icons/fa"
import type { IconType } from "react-icons"
import { BsBookHalf } from "react-icons/bs"
import bookAloneImg from "@/assets/images/Bookalone.png"

interface Props {
  onSelectBook: (id: string) => void
}

const ORANGE = "#ff6b00"

// Reads the same --dash-* CSS vars StudentLayout sets for dark mode
// (light-mode values as fallback), so this page re-themes with the portal.
const PAGE_BG     = 'var(--dash-page-bg, #ffffff)'
const CARD_BG     = 'var(--dash-card-bg, #ffffff)'
const PAGE_BORDER = 'var(--dash-border, #e2e8f0)'
const PAGE_TEXT   = 'var(--dash-text, #0f172a)'
const PAGE_GRAY   = 'var(--dash-gray, #64748b)'

/* ── category + author metadata per book id ── */
const BOOK_META: Record<string, { category: string; author: string; catColor: string; catBg: string }> = {
  c:           { category: "Programming",    author: "Brian Kernighan",    catColor: "#3b82f6", catBg: "#eff6ff" },
  react:       { category: "Web Development",author: "Kirupa Chinnathambi", catColor: "#06b6d4", catBg: "#ecfeff" },
  python:      { category: "Programming",    author: "Mark Lutz",           catColor: "#3b82f6", catBg: "#eff6ff" },
  java:        { category: "Programming",    author: "Herbert Schildt",     catColor: "#3b82f6", catBg: "#eff6ff" },
  html:        { category: "Web Development",author: "Jon Duckett",         catColor: "#06b6d4", catBg: "#ecfeff" },
  css:         { category: "Web Development",author: "Eric Meyer",          catColor: "#06b6d4", catBg: "#ecfeff" },
  javascript:  { category: "Web Development",author: "Kyle Simpson",        catColor: "#06b6d4", catBg: "#ecfeff" },
  csharp:      { category: "Programming",    author: "Andrew Troelsen",     catColor: "#3b82f6", catBg: "#eff6ff" },
  dsa:         { category: "Computer Science",author:"Thomas H. Cormen",    catColor: "#8b5cf6", catBg: "#f5f3ff" },
  genAI:       { category: "AI / ML",        author: "Anthropic Research",  catColor: "#ec4899", catBg: "#fdf2f8" },
  datascience: { category: "Data Science",   author: "Wes McKinney",        catColor: "#10b981", catBg: "#f0fdf4" },
  prompt:      { category: "AI / ML",        author: "OpenAI Community",    catColor: "#ec4899", catBg: "#fdf2f8" },
  mysql:       { category: "Database",       author: "Paul DuBois",         catColor: "#f59e0b", catBg: "#fffbeb" },
  node:        { category: "Web Development",author: "Shelley Powers",      catColor: "#06b6d4", catBg: "#ecfeff" },
  mongoDB:     { category: "Database",       author: "Shannon Bradshaw",    catColor: "#f59e0b", catBg: "#fffbeb" },
  express:     { category: "Web Development",author: "Azat Mardanov",       catColor: "#06b6d4", catBg: "#ecfeff" },
}

const CSE_CATEGORIES = ["Programming", "Web Development", "Data Science", "Computer Science", "AI / ML", "Database"]

/* ── branches: Computers (booksList above) + core branches from coreLibrary.json ── */
const BRANCH_ICONS: Record<string, IconType> = {
  cse: FaLaptopCode, ece: FaMicrochip, eee: FaBolt, mech: FaCogs, civil: FaHardHat,
}
// Accent colour per branch (icon chip + generated covers share the family)
const BRANCH_ACCENT: Record<string, string> = {
  cse: "#7c3aed", ece: "#2563eb", eee: "#d97706", mech: "#475569", civil: "#15803d",
}

const BRANCH_TABS = [
  { id: "cse", short: "Computers", name: "Computer Science & Engineering", count: booksList.length },
  ...coreBranches.map(b => ({ id: b.id, short: b.short, name: b.name, count: b.books.length })),
]

// Category badge colours for core-branch books, picked by a stable hash of the name
const CAT_PALETTE = [
  { catColor: "#3b82f6", catBg: "#eff6ff" },
  { catColor: "#8b5cf6", catBg: "#f5f3ff" },
  { catColor: "#10b981", catBg: "#f0fdf4" },
  { catColor: "#f59e0b", catBg: "#fffbeb" },
  { catColor: "#ec4899", catBg: "#fdf2f8" },
  { catColor: "#06b6d4", catBg: "#ecfeff" },
  { catColor: "#ef4444", catBg: "#fef2f2" },
  { catColor: "#6366f1", catBg: "#eef2ff" },
]
const catColors = (category: string) => {
  let h = 0
  for (const ch of category) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CAT_PALETTE[h % CAT_PALETTE.length]
}

// Generated-cover gradients for branches that have no cover images
const BRANCH_COVER: Record<string, string> = {
  ece:   "linear-gradient(150deg, #1e3a8a 0%, #2563eb 55%, #38bdf8 100%)",
  eee:   "linear-gradient(150deg, #78350f 0%, #d97706 55%, #fbbf24 100%)",
  mech:  "linear-gradient(150deg, #1f2937 0%, #475569 55%, #94a3b8 100%)",
  civil: "linear-gradient(150deg, #14532d 0%, #15803d 55%, #4ade80 100%)",
}

interface LibraryItem {
  key: string
  title: string
  author: string
  category: string
  image?: string
  catColor: string
  catBg: string
}

const itemsForBranch = (branchId: string): LibraryItem[] => {
  if (branchId === "cse") {
    return booksList.map(book => {
      const meta = BOOK_META[book.id] ?? { category: "General", author: "Author", catColor: "#64748b", catBg: "#f8fafc" }
      return { key: book.id, title: book.title, image: book.image, ...meta }
    })
  }
  const branch = coreBranches.find(b => b.id === branchId)
  return (branch?.books ?? []).map(b => ({
    key: coreBookKey(branchId, b.id),
    title: b.title,
    author: b.author,
    category: b.category,
    ...catColors(b.category),
  }))
}

const categoriesForBranch = (branchId: string, items: LibraryItem[]) =>
  ["All", ...(branchId === "cse" ? CSE_CATEGORIES : Array.from(new Set(items.map(i => i.category))))]

// Only the first few categories show as pills; the rest go in a "More" dropdown
const PILL_COUNT = 5

const pillStyle = (on: boolean): CSSProperties => ({
  padding: "6px 18px", borderRadius: 22,
  border: on ? `1px solid ${ORANGE}` : `1px solid ${PAGE_BORDER}`,
  background: on ? ORANGE : CARD_BG,
  color: on ? "#fff" : PAGE_TEXT,
  cursor: "pointer", fontSize: 12.5,
  fontWeight: on ? 700 : 500,
  whiteSpace: "nowrap", outline: "none",
})

const BookLibrary = ({ onSelectBook }: Props) => {
  const [branch, setBranch] = useState("cse")
  const [activeCategory, setActiveCategory] = useState("All")
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<"default" | "az" | "za">("default")
  const [openMenu, setOpenMenu] = useState<"more" | "filter" | null>(null)
  const moreRef = useRef<HTMLDivElement>(null)
  const filterRef = useRef<HTMLDivElement>(null)

  const items = useMemo(() => itemsForBranch(branch), [branch])
  const categories = useMemo(() => categoriesForBranch(branch, items), [branch, items])
  const PILL_CATS = categories.slice(0, PILL_COUNT)
  const MORE_CATS = categories.slice(PILL_COUNT)
  const moreActive = MORE_CATS.includes(activeCategory)

  const switchBranch = (id: string) => {
    setBranch(id)
    setActiveCategory("All")
    setOpenMenu(null)
  }

  // Close the More / Filter menus on an outside click
  useEffect(() => {
    if (!openMenu) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!moreRef.current?.contains(t) && !filterRef.current?.contains(t)) setOpenMenu(null)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [openMenu])

  const q = search.trim().toLowerCase()
  const filtered = items.filter(item => {
    const matchCat = activeCategory === "All" || item.category === activeCategory
    const matchSearch = !q || item.title.toLowerCase().includes(q) || item.author.toLowerCase().includes(q)
    return matchCat && matchSearch
  })
  if (sort !== "default") filtered.sort((a, b) => (sort === "az" ? 1 : -1) * a.title.localeCompare(b.title))

  return (
    <div style={{ minHeight: "100vh", background: PAGE_BG, padding: "0 0 40px" }}>

      {/* ── Hero Banner ── */}
      <div className="bl-hero" style={{
        margin: "20px 0 22px",
        borderRadius: 22,
        background: "linear-gradient(120deg, #faf5ff 0%, #f3e8ff 50%, #e9d5ff 100%)",
        border: "1px solid #e9d5ff",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        padding: "26px 36px",
        position: "relative",
        overflow: "hidden",
        minHeight: 200,
      }}>
        {/* decorative blobs */}
        <div style={{ position: "absolute", top: -70, right: -40, width: 300, height: 300, borderRadius: "50%", background: "rgba(139,92,246,0.10)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: -70, left: "42%", width: 160, height: 160, borderRadius: "50%", background: "rgba(139,92,246,0.06)", pointerEvents: "none" }} />

        {/* Left content */}
        <div style={{ position: "relative", zIndex: 2, maxWidth: "55%" }}>
          {/* Title row */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div style={{ width: 46, height: 46, borderRadius: 12, background: "#fff", boxShadow: "0 2px 12px rgba(139,92,246,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <BsBookHalf style={{ color: "#7c3aed", fontSize: 22 }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#0f172a", lineHeight: 1 }}>Books</div>
          </div>

          {/* Subtitle */}
          <div style={{ fontSize: 13, color: "#4c1d95", lineHeight: 1.6, marginBottom: 18 }}>
            Explore our handpicked collection of books<br />and enhance your knowledge.
          </div>

          {/* Feature badges */}
          <div style={{ display: "flex", gap: 24 }}>
            {[
              { Icon: FaStar,  label: "Curated",      sub: "Expert recommended" },
              { Icon: FaClock, label: "Learn Anytime", sub: "Read at your pace" },
              { Icon: FaBrain, label: "Grow Smarter",  sub: "Knowledge for success" },
            ].map(f => (
              <div key={f.label} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.6)", border: "1px solid #c4b5fd", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <f.Icon style={{ color: "#7c3aed", fontSize: 13 }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1e1b4b" }}>{f.label}</div>
                  <div style={{ fontSize: 10, color: "#5b21b6" }}>{f.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: book illustration */}
        <img
          src={bookAloneImg}
          alt="Books illustration"
          className="bl-hero-img"
          style={{ height: 190, width: "auto", objectFit: "contain", position: "relative", zIndex: 2, flexShrink: 0, marginRight: 12, filter: "drop-shadow(0 14px 22px rgba(76,29,149,0.22))" }}
        />
      </div>

      {/* ── Branch Selector ── */}
      <div className="bl-branch-head">
        <div className="bl-branch-label">Select your branch</div>
        <div className="bl-branch-current">{BRANCH_TABS.find(t => t.id === branch)?.name}</div>
      </div>
      <div className="bl-branches" role="tablist" aria-label="Branch">
        {BRANCH_TABS.map(t => {
          const Icon = BRANCH_ICONS[t.id] ?? FaBook
          const on = branch === t.id
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              title={t.name}
              className={`bl-branch${on ? " on" : ""}`}
              style={{ "--accent": BRANCH_ACCENT[t.id] ?? ORANGE } as CSSProperties}
              onClick={() => switchBranch(t.id)}
            >
              <span className="bl-branch-icon"><Icon /></span>
              <span className="bl-branch-text">
                <span className="bl-branch-name">{t.short}</span>
                <span className="bl-branch-count">{t.count} books</span>
              </span>
            </button>
          )
        })}
      </div>

      {/* ── Category Pills + Search/Filter ── */}
      <div className="bl-toolbar">
        <div className="bl-pills">
          {PILL_CATS.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)} style={pillStyle(activeCategory === cat)}>
              {cat}
            </button>
          ))}
          {MORE_CATS.length > 0 && (
            <div ref={moreRef} style={{ position: "relative" }}>
              <button onClick={() => setOpenMenu(openMenu === "more" ? null : "more")} style={{ ...pillStyle(moreActive), display: "inline-flex", alignItems: "center", gap: 6 }}>
                {moreActive ? activeCategory : `More (${MORE_CATS.length})`}
                <FaChevronDown style={{ fontSize: 9 }} />
              </button>
              {openMenu === "more" && (
                <div className="bl-menu" style={{ left: 0 }}>
                  {MORE_CATS.map(cat => (
                    <button key={cat} className={activeCategory === cat ? "on" : ""} onClick={() => { setActiveCategory(cat); setOpenMenu(null) }}>
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bl-tools">
          <label className="bl-search">
            <FaSearch style={{ color: PAGE_GRAY, fontSize: 13, flexShrink: 0 }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search books or authors..." />
          </label>
          <div ref={filterRef} style={{ position: "relative" }}>
            <button className={`bl-filter${sort !== "default" ? " on" : ""}`} title="Sort books" aria-label="Sort books" onClick={() => setOpenMenu(openMenu === "filter" ? null : "filter")}>
              <FaFilter style={{ fontSize: 13 }} />
            </button>
            {openMenu === "filter" && (
              <div className="bl-menu" style={{ right: 0 }}>
                {([["default", "Recommended order"], ["az", "Title A → Z"], ["za", "Title Z → A"]] as const).map(([v, label]) => (
                  <button key={v} className={sort === v ? "on" : ""} onClick={() => { setSort(v); setOpenMenu(null) }}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Divider ── */}
      <div style={{ height: 1, background: PAGE_BORDER, margin: "0 0 20px" }} />

      {/* ── Grid ── */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: PAGE_GRAY }}>
          <FaBook style={{ fontSize: 32, marginBottom: 12, color: "#cbd5e1" }} />
          <div style={{ fontWeight: 600 }}>No books found</div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20 }}>
          {filtered.map(book => {
            return (
              <div
                key={book.key}
                style={{
                  background: CARD_BG,
                  borderRadius: 16,
                  border: `1px solid ${PAGE_BORDER}`,
                  boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  transition: "box-shadow 0.2s, transform 0.2s",
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLDivElement).style.boxShadow = "0 8px 28px rgba(0,0,0,0.12)"
                  ;(e.currentTarget as HTMLDivElement).style.transform = "translateY(-3px)"
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.boxShadow = "0 2px 12px rgba(0,0,0,0.06)"
                  ;(e.currentTarget as HTMLDivElement).style.transform = "translateY(0)"
                }}
              >
                {/* Book cover */}
                <div style={{ height: 280, overflow: "hidden", background: PAGE_BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {book.image ? (
                    <img
                      src={book.image}
                      alt={book.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <div className="bl-gen-cover" style={{ background: BRANCH_COVER[branch] ?? BRANCH_COVER.mech }}>
                      <span className="bl-gen-branch">{BRANCH_TABS.find(t => t.id === branch)?.short}</span>
                      <BsBookHalf className="bl-gen-icon" />
                      <div className="bl-gen-title">{book.title}</div>
                      <div className="bl-gen-author">{book.author}</div>
                      <div className="bl-gen-cat">{book.category}</div>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div style={{ padding: "14px 14px 16px", display: "flex", flexDirection: "column", flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: PAGE_TEXT, marginBottom: 4, lineHeight: 1.35 }}>
                    {book.title}
                  </div>
                  <div style={{ fontSize: 11, color: PAGE_GRAY, marginBottom: 10 }}>{book.author}</div>

                  <div style={{ marginBottom: 12 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: book.catColor, background: book.catBg, borderRadius: 20, padding: "3px 10px" }}>
                      {book.category}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="bl-open-book"
                    aria-label={`Open ${book.title}`}
                    onClick={() => onSelectBook(book.key)}
                  >
                    <FaBookOpen aria-hidden="true" />
                    <span>Read book</span>
                    <FaArrowRight className="bl-open-arrow" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <style>{`
        .bl-branch-head { display: flex; align-items: baseline; gap: 12px; padding: 0 18px; margin-bottom: 10px; flex-wrap: wrap; }
        .bl-branch-label { font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: ${PAGE_GRAY}; }
        .bl-branch-current { font-size: 13px; font-weight: 600; color: ${PAGE_TEXT}; }
        .bl-branches { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; padding: 0 18px; margin-bottom: 22px; }
        .bl-branch { display: flex; align-items: center; gap: 12px; padding: 12px 14px; min-width: 0; text-align: left; background: ${CARD_BG}; border: 1.5px solid ${PAGE_BORDER}; border-radius: 14px; cursor: pointer; outline: none; transition: border-color .2s, box-shadow .2s, transform .2s, background .2s; }
        .bl-branch:hover { border-color: var(--accent); box-shadow: 0 6px 18px rgba(15,23,42,.08); transform: translateY(-2px); }
        .bl-branch:focus-visible { box-shadow: 0 0 0 3px rgba(255,107,0,.35); }
        .bl-branch-icon { width: 40px; height: 40px; flex-shrink: 0; border-radius: 11px; display: flex; align-items: center; justify-content: center; font-size: 18px; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); transition: background .2s, color .2s; }
        .bl-branch-text { display: flex; flex-direction: column; min-width: 0; }
        .bl-branch-name { font-size: 14.5px; font-weight: 800; color: ${PAGE_TEXT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bl-branch-count { font-size: 11.5px; font-weight: 500; color: ${PAGE_GRAY}; }
        .bl-branch.on { background: linear-gradient(135deg, ${ORANGE} 0%, #ff8f3d 100%); border-color: ${ORANGE}; box-shadow: 0 8px 22px rgba(255,107,0,.30); }
        .bl-branch.on .bl-branch-icon { background: rgba(255,255,255,.22); color: #fff; }
        .bl-branch.on .bl-branch-name { color: #fff; }
        .bl-branch.on .bl-branch-count { color: rgba(255,255,255,.88); }
        @media (max-width: 1100px) { .bl-branches { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (max-width: 600px) { .bl-branches { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        .bl-gen-cover { width: 100%; height: 100%; position: relative; display: flex; flex-direction: column; justify-content: center; padding: 22px 20px; color: #fff; text-align: left; overflow: hidden; }
        .bl-gen-cover::before { content: ""; position: absolute; left: 14px; top: 0; bottom: 0; width: 3px; background: rgba(255,255,255,.35); }
        .bl-gen-cover::after { content: ""; position: absolute; right: -60px; top: -60px; width: 180px; height: 180px; border-radius: 50%; background: rgba(255,255,255,.10); }
        .bl-gen-branch { position: absolute; top: 14px; right: 14px; font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; background: rgba(255,255,255,.2); border-radius: 20px; padding: 3px 10px; z-index: 1; }
        .bl-gen-icon { font-size: 28px; opacity: .85; margin: 0 0 14px 8px; }
        .bl-gen-title { font-size: 20px; font-weight: 900; line-height: 1.2; margin-left: 8px; text-shadow: 0 2px 8px rgba(0,0,0,.2); }
        .bl-gen-author { font-size: 12px; opacity: .9; margin: 10px 0 0 8px; }
        .bl-gen-cat { position: absolute; bottom: 16px; left: 28px; font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; opacity: .8; }
        .bl-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 18px 16px; flex-wrap: wrap; }
        .bl-pills { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
        .bl-tools { display: flex; align-items: center; gap: 10px; margin-left: auto; }
        .bl-search { width: 280px; margin: 0; background: ${CARD_BG}; border-radius: 12px; border: 1px solid ${PAGE_BORDER}; display: flex; align-items: center; gap: 8px; padding: 0 14px; height: 40px; cursor: text; }
        .bl-search:focus-within { border-color: ${ORANGE}; }
        .bl-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 13px; color: ${PAGE_TEXT}; }
        .bl-search input::placeholder { color: ${PAGE_GRAY}; }
        .bl-filter { display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; padding: 0; background: ${CARD_BG}; border: 1px solid ${PAGE_BORDER}; border-radius: 10px; cursor: pointer; }
        .bl-filter svg { color: ${PAGE_GRAY}; }
        .bl-filter.on { border-color: ${ORANGE}; color: ${ORANGE}; }
        .bl-filter.on svg { color: ${ORANGE}; }
        .bl-menu { position: absolute; top: calc(100% + 6px); z-index: 30; min-width: 190px; max-height: 300px; overflow-y: auto; background: ${CARD_BG}; border: 1px solid ${PAGE_BORDER}; border-radius: 12px; box-shadow: 0 12px 28px rgba(15,23,42,.14); padding: 6px; }
        .bl-menu button { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: ${PAGE_TEXT}; font-size: 12.5px; padding: 8px 12px; border-radius: 8px; cursor: pointer; white-space: nowrap; }
        .bl-menu button:hover { background: rgba(255,107,0,.08); }
        .bl-menu button.on { background: rgba(255,107,0,.12); color: ${ORANGE}; font-weight: 700; }
        .bl-open-book { margin-top: auto; width: 100%; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 9px; padding: 10px 14px; border: 1px solid #e85d04; border-radius: 10px; background: ${ORANGE}; color: #fff; font-size: 13px; font-weight: 700; letter-spacing: .01em; cursor: pointer; box-shadow: 0 3px 8px rgba(255,107,0,.2); transition: transform .18s ease, box-shadow .18s ease, background-color .18s ease; }
        .bl-open-book:hover { background: #e85d04; box-shadow: 0 6px 14px rgba(255,107,0,.25); transform: translateY(-1px); }
        .bl-open-book:active { transform: translateY(0); }
        .bl-open-book:focus-visible { outline: 3px solid rgba(255,107,0,.28); outline-offset: 3px; }
        .bl-open-book svg { font-size: 13px; }
        .bl-open-arrow { transition: transform .18s ease; }
        .bl-open-book:hover .bl-open-arrow { transform: translateX(3px); }
        @media (max-width: 767.98px) {
          .bl-hero { padding: 20px !important; }
          .bl-hero-img { display: none; }
          .bl-tools { width: 100%; }
          .bl-search { flex: 1; width: auto; }
        }
      `}</style>
    </div>
  )
}

export default BookLibrary
