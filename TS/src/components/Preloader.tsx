/**
 * Shown while a page's code is downloading (Suspense fallback for lazy routes).
 * The spinner and "Loading…" fade in only if the wait passes ~0.3s, so quick page switches don't flash.
 */
const Preloader = () => (
  <div className="preloader-wrap" role="status" aria-live="polite">
    <div className="preloader-center">
      <span className="preloader-spin" />
      <span>Loading…</span>
    </div>
    <style>{`
      .preloader-wrap { position: relative; min-height: 60vh; }
      .preloader-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
        color: var(--dash-gray, #64748b); font-size: .85rem; font-weight: 600; opacity: 0; animation: preloader-in .2s ease .3s forwards; }
      .preloader-spin { width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255,122,0,.18); border-top-color: #ff7a00;
        animation: preloader-rot .8s linear infinite; }
      @keyframes preloader-rot { to { transform: rotate(360deg); } }
      @keyframes preloader-in { to { opacity: 1; } }
    `}</style>
  </div>
)

export default Preloader
