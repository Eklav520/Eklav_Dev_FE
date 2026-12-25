/* Styles for the ECE Virtual Labs (dark lab theme). Scoped under .ece / .cl so the rest of the app is untouched. */
const css = `
.ece{--bg:#0a1020;--panel:#0f172a;--panel2:#121d35;--panel3:#16233f;--line:#22304d;--line2:#2c3c5e;--text:#e2e8f0;--muted:#8ea0bf;--accent:#f97316;--accent2:#fb923c;--violet:#8b5cf6;--green:#22c55e;
  color:var(--text);background:radial-gradient(1200px 500px at 80% -10%,#1d2a52 0%,transparent 60%),var(--bg);border-radius:18px;padding:22px 24px 28px;font-family:inherit;min-height:calc(100vh - 140px)}
.ece *{box-sizing:border-box}
.ece button{font-family:inherit}
.ece section{padding-top:0;padding-bottom:0} /* the app theme pads every <section> */
.ece-hero{position:relative;overflow:hidden;display:flex;justify-content:space-between;gap:24px;align-items:center;margin-bottom:18px;padding:24px 28px;border-radius:16px;background:radial-gradient(520px 220px at 88% 60%,rgba(37,99,235,.35),transparent 70%),linear-gradient(110deg,#0a1122 0%,#0c1a3a 55%,#0b2552 100%);border:1px solid rgba(56,189,248,.2);box-shadow:0 18px 40px -22px rgba(37,99,235,.7),inset 0 1px 0 rgba(255,255,255,.04)}
.ece-hero-bg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ece-hero-txt{position:relative;min-width:0}
.ece-hero h1{font-size:34px;font-weight:800;margin:0 0 8px;color:#fff;letter-spacing:-.5px;line-height:1.1}
.ece-hero h1 em{font-style:normal;background:linear-gradient(180deg,#fdba74,#f97316);-webkit-background-clip:text;background-clip:text;color:transparent}
.ece-hero h1 span{color:#64748b;font-weight:600}
.ece-hero-tag{display:flex;flex-wrap:wrap;align-items:center;gap:4px 0;font-size:14px;font-weight:600;color:#7dd3fc;letter-spacing:.3px;margin-bottom:8px}
.ece-hero-tag span{display:inline-flex;align-items:center}
.ece-hero-tag i{width:5px;height:5px;border-radius:50%;background:#fb923c;margin:0 10px;box-shadow:0 0 6px #fb923c}
.ece-hero p{margin:0;color:#94a3b8;font-size:14px}
.ece-hero-stats{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.ece-hero-stats span{font-size:12px;color:#cbd5e1;background:rgba(15,23,42,.6);border:1px solid rgba(148,163,184,.2);border-radius:999px;padding:4px 11px}
.ece-hero-stats b{color:#fff;margin-right:3px}
.ece-hero-art{position:relative;display:block;width:400px;height:149px;flex-shrink:0}
@media(max-width:1000px){.ece-hero-art{display:none}}
@media(max-width:600px){.ece-hero{padding:18px}.ece-hero h1{font-size:24px}}
.ece-tabs{display:grid;grid-template-columns:repeat(var(--tabs,3),minmax(0,1fr));gap:6px;width:100%;background:linear-gradient(180deg,rgba(22,33,60,.85),rgba(15,23,42,.85));border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:6px;margin-bottom:20px;backdrop-filter:blur(8px);box-shadow:inset 0 1px 0 rgba(255,255,255,.04),0 10px 30px -18px rgba(0,0,0,.8)}
.ece-tab{position:relative;display:flex;align-items:center;justify-content:center;gap:9px;border:0;background:transparent;color:#a8b5cc;padding:12px 16px;border-radius:10px;font-weight:600;font-size:14.5px;cursor:pointer;line-height:1.2;transition:background .15s,color .15s;white-space:nowrap}
.ece-tab + .ece-tab::before{content:'';position:absolute;left:-3px;top:28%;bottom:28%;width:1px;background:rgba(148,163,184,.16)}
.ece-tab.is-on::before,.ece-tab.is-on + .ece-tab::before{display:none}
.ece-tab:hover{background:rgba(148,163,184,.08);color:#fff}
.ece-tab.is-on{background:linear-gradient(180deg,#fb923c,#f97316);color:#fff;box-shadow:0 8px 22px -8px rgba(249,115,22,.75),inset 0 1px 0 rgba(255,255,255,.25)}
.ece-tab small{background:rgba(148,163,184,.18);color:#e2e8f0;border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:700}
.ece-tab.is-on small{background:rgba(255,255,255,.22);color:#fff}
.ece-tab:focus-visible{outline:2px solid #fdba74;outline-offset:2px}
@media(max-width:760px){.ece-tabs{grid-template-columns:1fr}.ece-tab::before{display:none}}
.ece-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-bottom:22px}
@media(max-width:1000px){.ece-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.ece-cards{grid-template-columns:1fr}}
.ece-card{--edge:#f97316;position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px;padding:12px 14px 14px;cursor:pointer;color:var(--text);border-radius:14px;
  background:linear-gradient(180deg,#13223d,#0e1a30);border:1px solid rgba(148,163,184,.22);transition:transform .15s,border-color .15s,box-shadow .15s}
.ece-card:hover{transform:translateY(-2px);border-color:rgba(255,122,26,.6);box-shadow:0 10px 28px -14px rgba(0,0,0,.7)}
.ece-card:focus-visible{outline:2px solid #ff7a1a;outline-offset:3px}
.ece-card-art{position:relative;display:block;width:100%;height:150px;border-radius:12px;overflow:hidden;background:#0f172a}
.ece-card-art svg{width:100%;height:100%;display:block;overflow:visible}
.ece-card.is-soon .ece-card-art svg{filter:saturate(.7) brightness(.85)}
.ece-card-soon{position:absolute;top:6px;right:6px;display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:800;color:#fde68a;background:rgba(15,23,42,.85);border:1px solid rgba(253,230,138,.35);border-radius:99px;padding:2px 7px}
.ece-card b{display:block;margin-top:4px;font-size:18px;font-weight:800;color:#fff;line-height:1.2}
.ece-card small{display:block;font-size:13.5px;color:#94a3b8;line-height:1.4}
.ece-card-cta{margin-top:auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:10px;border-top:1px solid rgba(148,163,184,.16);font-size:12.5px;color:#94a3b8}
.ece-card-cta i{font-style:normal;display:inline-flex;align-items:center;gap:5px;color:#fff;font-weight:800;font-size:13.5px;background:linear-gradient(180deg,#ff8a3d,#f06400);border-radius:9px;padding:7px 14px}
.ece-card-cta.soon{justify-content:center;color:#64748b;font-weight:700}
.ece-caption-tag{display:inline-flex;align-items:center;gap:8px;flex-shrink:0;background:linear-gradient(180deg,#fb923c,#f97316);color:#fff;font-weight:700;font-size:14.5px;padding:8px 16px;border-radius:9px;box-shadow:0 6px 18px -8px rgba(0,0,0,.7)}
/* a lab opens in a full-screen window */
.ece-labwin{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;background:radial-gradient(1200px 500px at 80% -10%,#1d2a52 0%,transparent 60%),var(--bg);animation:ece-labwin-in .18s ease-out}
@keyframes ece-labwin-in{from{opacity:0;transform:scale(.985)}to{opacity:1;transform:none}}
.ece-labwin-body{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column}
/* the lab fills the window edge to edge */
.ece-labwin-body > .cl{flex-shrink:0;border-radius:0;border-left:0;border-right:0}
.ece-labwin-body > .cl:last-child{flex:1 0 auto;border-top:0;border-bottom:0}
.ece-back{flex-shrink:0;padding-left:10px;padding-right:12px}
.ece-ws-ico{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:36px;height:36px;border-radius:10px;border:1px solid;margin-left:4px}
.ece-ws-ico svg{display:block}
.ece-labwin .cl-head .cl-actions > button[title='Full screen'],.ece-labwin .cl-head .cl-actions > button[title^='Exit full screen']{display:none}
.ece-labwin-x{margin-left:2px}
@media(min-width:1100px){.ece-labwin .cl-head{flex-wrap:nowrap}.ece-labwin .cl-title{flex:1 1 auto}.ece-labwin .cl-actions{flex-wrap:nowrap;flex-shrink:0}}
.ece-labwin-body > .cl:last-child .cl-body{flex:1;height:auto}
@media(min-width:1051px){.ece-labwin-body > .cl:last-child:has(> .cl-body){flex:1 1 0;min-height:560px}.ece-labwin-body > .cl:last-child .cl-body{grid-template-rows:minmax(0,1fr)}}
.ece-labwin-body .cm:not(.is-full) .cm-body{min-height:max(540px,calc(100vh - 100px))}
@media(min-width:1251px){.ece-labwin-body .cw-grid{grid-template-rows:max(440px,calc(100vh - 454px)) auto}}
.ece-flow{display:flex;align-items:stretch;gap:14px;margin-top:18px}
.ece-flow-head{display:flex;align-items:center;gap:12px;flex-shrink:0;background:linear-gradient(135deg,#4f46e5,#2563eb);color:#fff;border-radius:14px;padding:16px 20px}
.ece-flow-head b{font-size:17px;line-height:1.25}
.ece-flow-steps{flex:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;list-style:none;margin:0;padding:14px 16px;background:var(--panel);border:1px solid var(--line);border-radius:14px}
.ece-flow-steps li{position:relative;display:flex;align-items:flex-start;gap:9px;padding-right:18px}
.ece-flow-n{flex-shrink:0;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:3px}
.ece-flow-ico{flex-shrink:0;color:#e2e8f0}
.ece-flow-steps b{display:block;color:#fff;font-size:14px}
.ece-flow-steps span:not(.ece-flow-n){display:block;color:var(--muted);font-size:12px;line-height:1.35;margin-top:2px}
.ece-flow-arrow{position:absolute;right:0;top:6px;color:var(--muted)}
@media(max-width:1200px){.ece-flow{flex-direction:column}.ece-flow-steps{grid-template-columns:repeat(2,minmax(0,1fr))}.ece-flow-arrow{display:none}}
@media(max-width:700px){.ece-flow-steps{grid-template-columns:1fr}}
.ece-flash{position:fixed;right:24px;bottom:24px;z-index:3000;padding:12px 16px;border-radius:12px;font-weight:600;font-size:14px;box-shadow:0 16px 40px -10px rgba(0,0,0,.5);display:flex;gap:8px;align-items:center}
.ece-flash.ok{background:#052e1a;color:#86efac;border:1px solid #166534}.ece-flash.err{background:#3b0d0d;color:#fca5a5;border:1px solid #7f1d1d}

/* experiment banner */
.ece-pill{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;border-radius:999px;padding:2px 9px;background:#1e293b;color:#cbd5e1}
.ece-pill.basic{background:#052e2b;color:#5eead4}.ece-pill.intermediate{background:#2b2105;color:#fcd34d}.ece-pill.advanced{background:#2e0b1f;color:#f9a8d4}
.ece-pill.ok{background:#052e1a;color:#86efac}
.ece-pill.ece-pill-wip{background:#3b2a06;color:#fcd34d}
.ece-ip-head{display:flex;align-items:center;gap:10px;margin:2px 0 12px}
.ece-ip-head>b{font-size:17px;color:#f1f5f9}
.ece-ip-head>small{background:rgba(148,163,184,.2);color:#e2e8f0;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}
.ece-ip-status{margin-left:auto;background:#0f172a;color:#e2e8f0;border:1px solid rgba(148,163,184,.3);border-radius:10px;padding:8px 12px;font-size:13.5px}
.ece-ip-list{display:flex;flex-direction:column;gap:12px}
.ece-ip-card{display:flex;align-items:center;gap:18px;background:linear-gradient(180deg,rgba(22,33,60,.9),rgba(15,23,42,.9));border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:16px 20px;cursor:pointer;transition:border-color .15s,box-shadow .15s}
.ece-ip-card:hover,.ece-ip-card:focus-visible{border-color:rgba(251,146,60,.55);box-shadow:0 8px 22px -10px rgba(249,115,22,.35);outline:none}
.ece-ip-img{flex-shrink:0;width:132px;height:99px;border-radius:12px;object-fit:cover;background:#1e293b}
.ece-ip-img.is-icon{display:grid;place-items:center}
.ece-ip-img.is-pending{animation:ece-ip-pulse 1.6s ease-in-out infinite}
@keyframes ece-ip-pulse{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.ece-ip-img.is-pending{animation:none}}
.ece-ip-main{flex:1 1 0;min-width:0}
.ece-ip-main h4{margin:0 0 7px;font-size:16px;font-weight:700;color:#f8fafc}
.ece-ip-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.ece-ip-tag{font-size:11px;font-weight:700;padding:3px 10px;border-radius:6px;border:1px solid}
.ece-ip-main p{margin:8px 0 0;font-size:13px;line-height:1.5;color:#a8b5cc;max-width:600px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ece-ip-done{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12px;color:#8ea0bf}
.ece-ip-done b{color:#4ade80}
.ece-ip-col{flex:0 0 160px;align-self:stretch;display:flex;align-items:center;gap:10px;padding:0 18px;border-left:1px solid rgba(148,163,184,.16);color:#8ea0bf}
.ece-ip-col small{display:block;font-size:11.5px;color:#8ea0bf}
.ece-ip-col b{display:block;font-size:14px;color:#f1f5f9}
.ece-ip-st.is-new{color:#94a3b8!important}
.ece-ip-st.is-wip{color:#fcd34d!important}
.ece-ip-st.is-done{color:#4ade80!important}
.ece-ip-act{flex:0 0 220px;align-self:stretch;display:flex;align-items:center;padding-left:18px;border-left:1px solid rgba(148,163,184,.16)}
.ece-ip-act .ece-btn{width:100%;justify-content:center;padding:11px 14px;font-weight:700}
@media(max-width:1100px){.ece-ip-card{flex-wrap:wrap}.ece-ip-main{flex:1 1 calc(100% - 160px)}.ece-ip-col,.ece-ip-act{flex:1 1 auto;border-left:0;padding:0}.ece-ip-act .ece-btn{width:auto}}
@media(max-width:600px){.ece-ip-img{width:100%;height:auto;aspect-ratio:16/9}}
.ece-pill.ece-pill-new{background:#1e293b;color:#94a3b8}
.ece-mode-note{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:-8px 0 18px;padding:11px 16px;border-radius:12px;border:1px solid rgba(56,189,248,.28);background:linear-gradient(90deg,rgba(14,116,144,.22),rgba(15,23,42,.6));color:#cbd5e1;font-size:13.5px;line-height:1.45}
.ece-mode-note>svg{flex:0 0 auto;color:#38bdf8}
.ece-mode-note>span{flex:1 1 320px;min-width:0}
.ece-mode-note b{color:#f1f5f9}
.ece-mode-note.is-exp{border-color:rgba(251,146,60,.35);background:linear-gradient(90deg,rgba(194,65,12,.22),rgba(15,23,42,.6))}
.ece-mode-note.is-exp>svg{color:#fb923c}
.ece-mode-link{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-weight:700;font-size:13px;color:#7dd3fc;text-decoration:none;padding:7px 12px;border-radius:9px;border:1px solid rgba(125,211,252,.35);background:rgba(15,23,42,.5)}
.ece-mode-link:hover{color:#fff;border-color:#7dd3fc}
.ece-mode-note.is-exp .ece-mode-link{color:#fdba74;border-color:rgba(253,186,116,.4)}
.ece-mode-note.is-exp .ece-mode-link:hover{color:#fff;border-color:#fdba74}

/* experiments grid */
.ece-filter{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;align-items:center}
.ece-chip{border:1px solid var(--line);background:var(--panel);color:#cbd5e1;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:600;cursor:pointer}
.ece-chip.is-on{border-color:var(--accent);color:#fff;background:rgba(249,115,22,.15)}
.ece-search{margin-left:auto;display:flex;align-items:center;gap:6px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:0 10px;color:var(--muted)}
.ece-search input{background:transparent;border:0;outline:0;color:var(--text);padding:8px 4px;font-size:13px;width:220px}
.ece-exps{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px}
.ece-exp{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:8px}
.ece-exp:hover{border-color:var(--line2)}
.ece-exp-top{display:flex;align-items:center;gap:10px}
.ece-exp-ico{width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ece-exp h4{margin:0;font-size:15px;color:#fff;font-weight:700;line-height:1.3}
.ece-exp p{margin:0;color:var(--muted);font-size:13px;line-height:1.5;flex:1}
.ece-exp-meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.ece-exp-meta .ece-btn{margin-left:auto}

/* buttons */
.ece-btn,.cl-btn{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line2,#2c3c5e);background:#16223d;color:#e2e8f0;padding:8px 14px;border-radius:10px;font-weight:600;font-size:13.5px;cursor:pointer;white-space:nowrap;line-height:1.2}
.ece-btn:hover:not(:disabled),.cl-btn:hover:not(:disabled){background:#1c2b4c;border-color:#3b4f78}
.ece-btn:disabled,.cl-btn:disabled{opacity:.45;cursor:not-allowed}
.ece-btn-primary,.cl-btn-primary{background:linear-gradient(180deg,#fb923c,#f97316);border-color:#f97316;color:#fff}
.ece-btn-primary:hover:not(:disabled),.cl-btn-primary:hover:not(:disabled){background:linear-gradient(180deg,#fdba74,#fb923c);border-color:#fb923c}
.ece-btn-ai,.cl-btn-ai{background:linear-gradient(180deg,#6d28d9,#5b21b6);border-color:#7c3aed;color:#fff}
.ece-btn-ai:hover:not(:disabled),.cl-btn-ai:hover:not(:disabled){background:linear-gradient(180deg,#7c3aed,#6d28d9)}
.ece-btn-sm,.cl-btn-sm{padding:6px 10px;font-size:12.5px;border-radius:8px}
.cl-btn-icon{padding:8px 9px}
.cl-btn-danger{color:#fca5a5}
.cl-btn-run{background:linear-gradient(180deg,#22c55e,#16a34a);border-color:#16a34a;color:#fff;min-width:110px;justify-content:center}
.cl-btn-run:hover:not(:disabled){background:linear-gradient(180deg,#4ade80,#22c55e)}

/* ── the lab workspace ── */
.cl{--bg:#0a1020;--panel:#0f172a;--panel2:#121d35;--panel3:#16233f;--line:#22304d;--line2:#2c3c5e;--text:#e2e8f0;--muted:#8ea0bf;--accent:#f97316;
  background:var(--panel);border:1px solid var(--line);border-radius:16px;overflow:hidden;color:var(--text);display:flex;flex-direction:column}
.cl.is-full{position:fixed;inset:0;z-index:2000;border-radius:0}
.cl-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line);background:linear-gradient(180deg,var(--panel2),var(--panel));flex-wrap:wrap}
.cl-title{display:flex;align-items:center;gap:10px;min-width:0}
.cl-title h3{margin:0;font-size:19px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cl-live{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);margin-left:8px}
.cl-live i{width:8px;height:8px;border-radius:50%;background:#64748b}
.cl-live.is-on{color:#4ade80}.cl-live.is-on i{background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.18);animation:cl-pulse 1.6s infinite}
@keyframes cl-pulse{50%{box-shadow:0 0 0 7px rgba(34,197,94,0)}}
.cl-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.cl-body{display:grid;grid-template-columns:250px minmax(0,1fr) 400px;height:640px;min-height:0}
.cl.is-full .cl-body{height:auto;flex:1}
@media(max-width:1350px){.cl-body{grid-template-columns:220px minmax(0,1fr) 340px}}
@media(max-width:1050px){.cl-body{grid-template-columns:1fr;height:auto}.cl-canvas-wrap{height:520px}.cl-pal{max-height:300px}}

/* palette */
.cl-pal{border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0;background:#0d1528}
.cl-pal-h{font-weight:700;font-size:15px;color:#fff;padding:14px 14px 8px}
.cl-search{display:flex;align-items:center;gap:6px;margin:0 12px 10px;background:var(--panel3);border:1px solid var(--line);border-radius:9px;padding:0 9px;color:var(--muted)}
.cl-search input{background:transparent;border:0;outline:0;color:var(--text);padding:7px 2px;font-size:13px;width:100%}
.cl-groups{overflow:auto;padding:0 10px 12px;flex:1}
.cl-groups::-webkit-scrollbar,.cl-res-body::-webkit-scrollbar,.sl-ctrl::-webkit-scrollbar{width:8px}
.cl-groups::-webkit-scrollbar-thumb,.cl-res-body::-webkit-scrollbar-thumb,.sl-ctrl::-webkit-scrollbar-thumb{background:#26365a;border-radius:8px}
.cl-group{margin-bottom:8px}
.cl-group-h{width:100%;display:flex;align-items:center;gap:6px;background:var(--panel3);border:1px solid var(--line);color:#e2e8f0;border-radius:8px;padding:7px 9px;font-size:13px;font-weight:600;cursor:pointer}
.cl-group-h small{margin-left:auto;color:var(--muted);font-weight:500}
.cl-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}
.cl-tile{display:flex;flex-direction:column;align-items:center;gap:3px;background:#111b31;border:1px solid var(--line);border-radius:9px;padding:7px 3px 6px;color:#cbd5e1;cursor:grab;font-size:10.5px;line-height:1.15;text-align:center;min-height:68px}
.cl-tile:hover:not(:disabled){border-color:#3b4f78;background:#152240;color:#fff}
.cl-tile.is-on{border-color:var(--accent);background:rgba(249,115,22,.12);color:#fff}
.cl-tile span{display:block;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.cl-ico{width:46px;height:30px;overflow:visible}

/* canvas */
.cl-canvas-wrap{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid var(--line)}
.cl-tools{display:flex;align-items:center;gap:4px;padding:8px 10px;border-bottom:1px solid var(--line);background:#0d1528;flex-wrap:wrap}
.cl-tool{display:inline-flex;align-items:center;gap:5px;height:32px;min-width:34px;justify-content:center;padding:0 8px;border-radius:8px;border:1px solid transparent;background:transparent;color:#cbd5e1;cursor:pointer;font-size:12.5px;font-weight:600}
.cl-tool:hover:not(:disabled){background:var(--panel3);color:#fff}
.cl-tool.is-on{background:#1d4ed8;border-color:#3b82f6;color:#fff}
.cl-tool:disabled{opacity:.35;cursor:not-allowed}
.cl-sep{width:1px;height:20px;background:var(--line);margin:0 4px}
.cl-grow{flex:1}
.cl-zoom{font-size:12px;color:var(--muted);min-width:40px;text-align:center}
.cl-canvas{position:relative;flex:1;min-height:0;background:#0b1326;overflow:hidden}
.cl-svg{width:100%;height:100%;display:block;touch-action:none;user-select:none}
.cl-svg.tool-wire,.cl-svg.tool-place{cursor:crosshair}.cl-svg.tool-delete{cursor:not-allowed}.cl-svg.tool-text{cursor:text}
.cl-dot{fill:#22304d}
.cl-wire{fill:none;stroke:#e2e8f0;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.cl-wire.is-sel{stroke:#fb923c;stroke-width:3}
.cl-wire.is-draft{stroke:#fb923c;stroke-dasharray:6 4}
.cl-wire.is-hi{stroke:#4ade80}.cl-wire.is-lo{stroke:#475569}
.cl-junction{fill:#e2e8f0}
.cl-flow-layer{pointer-events:none}
.cl-flow{fill:none;stroke:#fbbf24;stroke-width:4.4;stroke-linecap:round;stroke-dasharray:0 18;filter:drop-shadow(0 0 2.5px rgba(251,191,36,.95))}
.cl-flow.is-part{stroke-width:3.6;opacity:.85}
.cl-flow.elec{stroke:#38bdf8;filter:drop-shadow(0 0 2.5px rgba(56,189,248,.95))}
.cl-tube{stroke:rgba(251,191,36,.16);stroke-linecap:round;fill:none}
.cl-tube.elec{stroke:rgba(56,189,248,.16)}
.cl-fdot{fill:#fff3c4;stroke:rgba(251,191,36,.55);stroke-width:3.2}.cl-fdot.elec{fill:#e0f2fe;stroke:rgba(56,189,248,.55)}
.cl-ftag rect{fill:rgba(15,23,42,.92);stroke:rgba(251,191,36,.7);stroke-width:1}
.cl-ftag text{fill:#fde68a;font-size:10.5px;font-weight:800;font-family:ui-sans-serif,system-ui,sans-serif}
.cl-ftag.elec rect{stroke:rgba(56,189,248,.7)}.cl-ftag.elec text{fill:#bae6fd}
.cl-flowbar{position:absolute;right:12px;bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100% - 290px);background:rgba(13,21,40,.95);border:1px solid var(--line2);border-radius:12px;padding:6px 8px;font-size:12px;color:#cbd5e1;box-shadow:0 10px 30px -12px rgba(0,0,0,.6)}
.cl-flow-t{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line2);background:#16233f;color:#cbd5e1;font-weight:700;font-size:12px;border-radius:8px;padding:5px 9px;cursor:pointer}
.cl-flow-t i{font-style:normal;font-size:10px;font-weight:800;border-radius:99px;padding:1px 6px;background:#334155;color:#cbd5e1}
.cl-flow-t.is-on{border-color:rgba(251,191,36,.6);color:#fde68a}.cl-flow-t.is-on i{background:#f59e0b;color:#1c1917}
.cl-flow-seg{display:inline-flex;background:#0b1326;border:1px solid var(--line2);border-radius:8px;padding:2px}
.cl-flow-seg button{border:0;background:transparent;color:#94a3b8;font-weight:700;font-size:11.5px;padding:4px 9px;border-radius:6px;cursor:pointer}
.cl-flow-seg button.is-on{background:#1e293b;color:#fff}
.cl-flow-hint{display:inline-flex;align-items:center;gap:6px;color:#94a3b8;white-space:nowrap}
.cl-flow-hint b{width:8px;height:8px;border-radius:50%;background:#fbbf24;box-shadow:0 0 6px #fbbf24}.cl-flow-hint b.elec{background:#38bdf8;box-shadow:0 0 6px #38bdf8}
.cl-flow-hint em{font-style:normal;color:#fde68a;font-weight:700}
.cl-flow-speed{display:inline-flex;align-items:center;gap:6px;color:#94a3b8;font-weight:700;font-size:11.5px;margin:0}
.cl-flow-speed select{background:#0b1326;color:#fff;border:1px solid var(--line2);border-radius:7px;padding:3px 6px;font-size:12px;font-weight:700}
.cl-trace-route{stroke:rgba(251,191,36,.28);stroke-width:2.4;stroke-dasharray:5 5;fill:none}
.cl-trace-route.elec{stroke:rgba(56,189,248,.28)}
.cl-trace-route.is-jump{stroke-dasharray:2 6;stroke-opacity:.6}
.cl-trace-done{fill:none;stroke:#fbbf24;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 3px rgba(251,191,36,.9))}
.cl-trace-done.elec{stroke:#38bdf8;filter:drop-shadow(0 0 3px rgba(56,189,248,.9))}
.cl-trace-pulse{fill:#fff7d6;stroke:#fbbf24;stroke-width:2.5;filter:drop-shadow(0 0 6px #fbbf24) drop-shadow(0 0 12px #f59e0b)}
.cl-trace-pulse.elec{fill:#e0f2fe;stroke:#38bdf8;filter:drop-shadow(0 0 6px #38bdf8) drop-shadow(0 0 12px #0ea5e9)}
.cl-trace-tail{fill:#fbbf24}.cl-trace-tail.elec{fill:#38bdf8}
.cl-trace-hl{fill:rgba(251,191,36,.08);stroke:#fbbf24;stroke-width:1.6;stroke-dasharray:4 3}
.cl-trace-hl.elec{fill:rgba(56,189,248,.08);stroke:#38bdf8}
.cl-trace{position:absolute;left:12px;top:12px;max-width:calc(100% - 24px);background:rgba(13,21,40,.96);border:1px solid var(--line2);border-radius:12px;padding:8px 10px;box-shadow:0 12px 30px -12px rgba(0,0,0,.6);font-size:12px;color:#cbd5e1}
.cl-trace-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:7px}
.cl-trace-h b{display:inline-flex;align-items:center;gap:5px;color:#fde68a;font-size:12.5px}
.cl-trace-h span{color:#64748b;font-size:11px}
.cl-trace-ctl{display:inline-flex;gap:4px;margin-left:auto}
.cl-trace-ctl button{display:inline-flex;align-items:center;justify-content:center;width:26px;height:24px;border:1px solid var(--line2);background:#16233f;color:#e2e8f0;border-radius:7px;cursor:pointer}
.cl-trace-ctl button:hover{border-color:#fbbf24;color:#fde68a}
.cl-trace-steps{display:flex;align-items:center;flex-wrap:wrap;gap:4px;list-style:none;margin:0;padding:0}
.cl-trace-steps li{display:inline-flex;align-items:center;gap:4px}
.cl-trace-arr{color:#475569}
.cl-trace-chip{display:inline-flex;flex-direction:column;line-height:1.15;border:1px solid var(--line2);background:#0f1a33;border-radius:8px;padding:4px 9px;min-width:62px;transition:all .2s}
.cl-trace-chip small{font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
.cl-trace-chip b{font-size:12.5px;color:#e2e8f0}
.cl-trace-chip em{font-style:normal;font-size:10.5px;color:#94a3b8}
.cl-trace-steps li.is-done .cl-trace-chip{border-color:rgba(34,197,94,.45)}.cl-trace-steps li.is-done .cl-trace-chip small{color:#4ade80}
.cl-trace-steps li.is-now .cl-trace-chip{border-color:#fbbf24;background:rgba(251,191,36,.12);box-shadow:0 0 0 1px rgba(251,191,36,.35),0 0 14px -4px #fbbf24}
.cl-trace-steps li.is-now .cl-trace-chip small{color:#fbbf24}
.cl-trace-steps li.is-done .cl-trace-arr{color:#4ade80}
@media (prefers-reduced-motion:reduce){.cl-flow{filter:none}}
.cl-pin{fill:#0b1326;stroke:#64748b;stroke-width:1.2;opacity:0;transition:opacity .1s}
.cl-svg:hover .cl-pin{opacity:1}
.cl-part.is-sel .cl-pin{opacity:1;stroke:#fb923c}
.cl-part.is-toggle{cursor:pointer}
.cl-selbox{fill:rgba(249,115,22,.06);stroke:#fb923c;stroke-width:1.2;stroke-dasharray:4 3}
.cl-lbl text{fill:#e2e8f0;font-size:11.5px;font-weight:600;pointer-events:none}
.cl-lbl text.cl-val{fill:#94a3b8;font-weight:500;font-size:11px}
.cl-note{fill:#fcd34d;font-size:13px;font-weight:600;cursor:move}
.cl-note.is-sel{fill:#fb923c}
.cl-cursor{fill:none;stroke:#fb923c;stroke-width:1.5}
.cp line,.cp path,.cp circle,.cp rect,.cp polyline{fill:none;stroke:#e2e8f0;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.cl-ico line,.cl-ico path,.cl-ico circle,.cl-ico rect{fill:none;stroke:#cbd5e1;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.cp .cp-thick line,.cp .cp-thick,.cl-ico .cp-thick line,.cl-ico .cp-thick{stroke-width:3}
.cp .cp-fill,.cl-ico .cp-fill{fill:#e2e8f0}
.cp .cp-fill-soft{fill:#13203b}.cl-ico .cp-fill-soft{fill:#13203b}
.cp .cp-hi,.cl-ico .cp-hi{fill:#14532d;stroke:#4ade80}
.cp .cp-lcd{fill:#052e1a;stroke:#166534}
.cp .cp-glow,.cl-ico .cp-glow{stroke:none!important;filter:blur(4px)}
.cp text.cp-t,.cl-ico text.cp-t{fill:#e2e8f0;stroke:none;font-weight:700;font-family:inherit}
.cp .cp-seg{stroke:#1f2b46;stroke-width:4}.cp .cp-seg-on{stroke:#f43f5e;stroke-width:4}
.cl-ico .cp-seg{stroke:#475569;stroke-width:5}.cl-ico .cp-seg-on{stroke:#f43f5e;stroke-width:5}
.cp .cp-spin{stroke:#4ade80;stroke-dasharray:6 6;animation:cl-spin 1s linear infinite;transform-origin:0 0}
@keyframes cl-spin{to{transform:rotate(360deg)}}
.cp .cp-buzz path{stroke:#fbbf24}
.cl-hint{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;color:var(--muted);pointer-events:none;padding:30px}
.cl-hint b{color:#e2e8f0;font-size:15px}.cl-hint span{max-width:420px;font-size:13px;line-height:1.6}
.cl kbd,.ece kbd{background:#1e293b;border:1px solid #334155;border-bottom-width:2px;border-radius:5px;padding:0 5px;font-size:11px;color:#e2e8f0;font-family:inherit}
.cl-mode{position:absolute;left:50%;transform:translateX(-50%);top:10px;background:rgba(15,23,42,.94);border:1px solid var(--line2);border-radius:999px;padding:6px 14px;font-size:12px;color:#cbd5e1;white-space:nowrap;pointer-events:none}
.cl-tip{position:fixed;z-index:3000;background:#0b1220;border:1px solid #334155;color:#e2e8f0;font-size:12px;padding:6px 9px;border-radius:8px;pointer-events:none;box-shadow:0 8px 20px rgba(0,0,0,.4)}

/* inspector */
.cl-insp{position:absolute;left:12px;bottom:12px;width:250px;max-height:calc(100% - 24px);overflow:auto;background:rgba(13,21,40,.97);border:1px solid var(--line2);border-radius:12px;padding:12px;box-shadow:0 16px 40px -12px rgba(0,0,0,.6)}
.cl-insp-h{display:flex;align-items:baseline;gap:8px}
.cl-insp-h b{color:#fff;font-size:14.5px}.cl-insp-h span{color:var(--muted);font-size:12px}
.cl-x{margin-left:auto;background:transparent;border:0;color:var(--muted);cursor:pointer;padding:2px;border-radius:6px;display:inline-flex}
.cl-x:hover{background:var(--panel3);color:#fff}
.cl-insp-help{font-size:12px;color:var(--muted);margin:4px 0 8px;line-height:1.45}
.cl-field{display:block;margin-bottom:9px}
.cl-field>span{display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px;font-weight:600}
.cl-field small{display:block;color:var(--muted);font-size:11px;margin-top:3px}
.cl-field select,.cl-eng input,.sl-text input,.sl-text select,.sl-comp select,.cl-start select,.cl-tb{width:100%;background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:8px;padding:6px 8px;font-size:13px;outline:0}
.cl-field select:focus,.cl-eng input:focus{border-color:#fb923c}
.cl-field input[type=range],.sl-num input{width:100%;accent-color:#f97316}
.cl-eng{display:flex;align-items:center;position:relative}
.cl-eng em{position:absolute;right:9px;font-style:normal;color:var(--muted);font-size:12px;pointer-events:none}
.cl-eng.is-bad input{border-color:#ef4444}
.cl-switch{display:inline-flex;align-items:center;gap:8px;background:#0b1326;border:1px solid var(--line2);color:#cbd5e1;border-radius:999px;padding:4px 10px 4px 4px;font-size:12px;font-weight:700;cursor:pointer}
.cl-switch i{width:18px;height:18px;border-radius:50%;background:#475569}
.cl-switch.is-on{color:#86efac;border-color:#166534}.cl-switch.is-on i{background:#22c55e}
.cl-read{display:flex;flex-wrap:wrap;gap:6px 12px;background:#052e1a;border:1px solid #14532d;border-radius:8px;padding:7px 9px;font-size:12px;color:#86efac;margin-bottom:8px}
.cl-read b{color:#dcfce7}
.cl-insp-foot{display:flex;gap:6px}

/* results */
.cl-res{display:flex;flex-direction:column;min-height:0;background:#0d1528}
.cl-res-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px 6px}
.cl-res-h b{font-size:15px;color:#fff}
.cl-tb{width:auto;font-size:12px;padding:5px 6px}
.cl-tabs{display:flex;gap:2px;padding:0 10px;border-bottom:1px solid var(--line)}
.cl-tabs button{background:transparent;border:0;color:var(--muted);padding:9px 10px;font-size:13px;font-weight:600;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.cl-tabs button:hover{color:#e2e8f0}
.cl-tabs button.is-on{color:#fff;border-bottom-color:#f97316;background:linear-gradient(180deg,transparent,rgba(249,115,22,.1))}
.cl-res-body{flex:1;overflow:auto;padding:12px;min-height:0}
.cl-run{display:flex;gap:8px;padding:12px;border-top:1px solid var(--line);justify-content:space-between}
.cl-msg{display:flex;gap:8px;align-items:flex-start;background:#2b2105;border:1px solid #713f12;color:#fde68a;border-radius:9px;padding:8px 10px;font-size:12px;margin-bottom:10px;line-height:1.45}
.cl-msg.is-err{background:#3b0d0d;border-color:#7f1d1d;color:#fecaca}
.cl-msg svg{flex-shrink:0;margin-top:1px}
/* explained problems, unknown states */
.cl-dmg.li{max-height:none;margin-bottom:10px;border:1px solid #b45309;border-radius:10px;overflow:hidden}
.li .cl-dmg-h{position:static;background:#78350f}.li .cl-dmg-h small{color:#fde68a;font-size:12px}.li dt{color:#fbbf24}.li dd b{color:#fff}
.hd-x rect,.hd-wave-svg .hd-wb .hd-x path{fill:rgba(239,68,68,.22);stroke:#ef4444;stroke-width:1.2}
.hd-x text,.hd-wave-svg .hd-wb .hd-x text{fill:#fca5a5;font-size:11px;font-weight:700}
.cl-wire.is-x{stroke:#ef4444;stroke-dasharray:4 4}.cl-xmark{fill:#f87171;font-size:14px;font-weight:800}.er-truth td.is-x{color:#f87171;font-weight:800}
.eb .hd-late,.hd .hd-late{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:7px;font-size:12px;color:#cbd5e1;margin:8px 0;text-align:left}.hd-late input{width:auto;margin:0;accent-color:#f97316}
/* breadboard */
.bb{touch-action:manipulation;user-select:none}
.bb.is-wiring{cursor:crosshair}.bb.is-placing{cursor:copy}
.bb-t{fill:#94a3b8;font-size:7.5px;font-weight:600}.bb-t.is-p{fill:#ef4444;font-size:10px}.bb-t.is-n{fill:#3b82f6;font-size:10px}
.bb-l{fill:#f8fafc;stroke:#0f172a;stroke-width:3;paint-order:stroke;stroke-linejoin:round;font-size:9.5px;font-weight:700;pointer-events:none}
.bb-pn{fill:#475569;font-size:6.5px;font-weight:700;pointer-events:none}.bb-pn.is-a{fill:#dc2626;font-size:10px}.bb-pn.is-l{fill:#f8fafc}
.eb-devg[data-part^='lcd'] .bb-pn,.eb-devg[data-part^='sonar'] .bb-pn{fill:#f0fdf4;font-size:5.5px}
.bb-9v{fill:#f8fafc;font-size:13px;font-weight:800}
.bb-wire path{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.bb-wire .bb-edge{stroke:#94a3b8;stroke-width:4.4;opacity:.55}
.bb-wire{cursor:pointer}.bb-wire:hover .bb-edge,.bb-wire.is-sel .bb-edge{stroke:#fb923c;stroke-width:7;opacity:.9}
.bb-strip{fill:rgba(34,197,94,.32);stroke:#22c55e;stroke-width:1;pointer-events:none}
.bb-term{fill:none;stroke:#f97316;stroke-width:2;pointer-events:none}.bb-term.is-from{fill:rgba(249,115,22,.5)}
.bb-draft{stroke:#fb923c;stroke-width:3;stroke-dasharray:6 4;pointer-events:none}
.bb-foot{fill:rgba(34,197,94,.6);stroke:#16a34a}.bb-foot.is-bad{fill:rgba(239,68,68,.7);stroke:#dc2626}
.eb-devg .bb-l.is-r{display:none}.eb-devg:hover .bb-l.is-r,.eb-devg.is-sel .bb-l.is-r{display:inline}
.eb .cw-results .cl-dmg{max-height:none;margin-bottom:10px;border:1px solid #b91c1c;border-radius:10px;overflow:hidden}
.eb .cw-results .cl-dmg-h{position:static}
.bb-spin{animation:cl-spin 1s linear infinite}
.bb-hint{position:absolute;left:10px;bottom:8px;background:rgba(10,18,34,.88);border:1px solid var(--line2);color:#cbd5e1;border-radius:8px;padding:4px 10px;font-size:12px;pointer-events:none}
.bb-hint b{color:#fff}
.bb-conn{margin-bottom:8px;font-size:12px}.bb-conn .is-open td{color:#fca5a5}
.eb-empty.is-warn{border:1px solid #b45309;background:#2b2105;color:#fde68a}
/* component damage */
.cl-part.is-burnt .cp line,.cl-part.is-burnt .cp path,.cl-part.is-burnt .cp circle,.cl-part.is-burnt .cp rect{stroke:#78716c}
.cl-heat{fill:#f97316;filter:blur(6px);pointer-events:none;animation:cl-heat .35s ease-in-out infinite alternate}
@keyframes cl-heat{from{fill:#f97316}to{fill:#ef4444}}
.cl-scorch{fill:#0c0a09;fill-opacity:.72;stroke:#ea580c;stroke-opacity:.55;stroke-width:1.5}
.cl-crack{fill:none;stroke:#fb923c;stroke-width:1.6;stroke-linejoin:round}
.cl-smoke{fill:#94a3b8;opacity:0;filter:blur(3px);transform-box:fill-box;transform-origin:center;animation:cl-smoke 2.4s ease-out infinite}
@keyframes cl-smoke{0%{opacity:0;transform:translateY(0) scale(.6)}20%{opacity:.6}100%{opacity:0;transform:translateY(-58px) scale(2.6)}}
.cl-flash{fill:#fff7d6;opacity:0;pointer-events:none;filter:blur(3px);transform-box:fill-box;transform-origin:center;animation:cl-flash .45s ease-out 1}
@keyframes cl-flash{0%{opacity:1;transform:scale(.4)}35%{opacity:.95;transform:scale(1.5)}100%{opacity:0;transform:scale(2.2)}}
.cl-glass-hole{fill:#0b1326}.cl-glass{fill:rgba(186,230,253,.2);stroke:#bae6fd;stroke-width:1.4;stroke-linejoin:round}.cl-filament{fill:none;stroke:#fb923c;stroke-width:1.6;stroke-linecap:round}
.cl-shard{fill:rgba(186,230,253,.55);stroke:#e0f2fe;stroke-width:.8;transform:translate(var(--x),var(--y)) rotate(var(--r));animation:cl-shard .7s cubic-bezier(.12,.8,.3,1) 1}
@keyframes cl-shard{from{transform:translate(var(--x0),var(--y0)) rotate(0)}to{transform:translate(var(--x),var(--y)) rotate(var(--r))}}
.cl-burnt-tag{fill:#7f1d1d;stroke:#ef4444;stroke-width:1}
.cl-burnt-text{fill:#fff;font-size:10px;font-weight:700}
.cl-dmg{flex-shrink:0;max-height:46%;overflow:auto;border-top:1px solid #b91c1c;background:#0f1424}
.cl-dmg-h{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:8px 12px;background:#7f1d1d;color:#fff}
.cl-dmg-h b{flex:1;font-size:14px}
.cl-dmg-row{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);border-bottom:1px solid var(--line)}
.cl-dmg dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0;padding:10px 12px;font-size:12.5px;line-height:1.45;align-content:start}
.cl-dmg dt{color:#fca5a5;font-weight:600}.cl-dmg dd{margin:0;color:#e2e8f0}.cl-dmg dd small{color:var(--muted)}
.cl-dmg-fix{padding:10px 12px;background:#06251a;border-left:1px solid #14532d;font-size:12.5px;line-height:1.45;color:#dcfce7}
.cl-dmg-fix b{display:flex;align-items:center;gap:6px;color:#4ade80;font-size:13px}
.cl-dmg-fix ol{margin:6px 0 8px;padding-left:18px}
@media(max-width:700px){.cl-dmg-row{grid-template-columns:1fr}.cl-dmg-fix{border-left:0}}
@media(prefers-reduced-motion:reduce){.cl-flash,.cl-shard{animation:none}.cl-heat{animation:none}.cl-smoke{animation:none;opacity:.3;transform:translateY(-22px) scale(1.6)}}
.cl-start{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12px;color:var(--muted)}
.cl-start select{width:auto;flex:1}
.cl-bode-bar{display:flex;align-items:center;gap:8px;justify-content:space-between;font-size:12px;color:var(--muted);margin-bottom:8px}
.er-scope{position:relative}
.er-screen{fill:#060c19;stroke:#1f2b46}
.er-grid{stroke:#1a2642;stroke-width:1}
.er-grid-mid{stroke:#2a3a60}
.er-mark{stroke:#f97316;stroke-dasharray:3 3;stroke-width:1}
.er-ax{fill:#8ea0bf;font-size:10.5px}
.er-ax-title{fill:#a9b8d3;font-size:11px}
.er-leg{fill:#e2e8f0;font-size:11.5px;font-weight:600}
.er-trace{fill:none;stroke-width:2;stroke-linejoin:round}
.er-logic{stroke:#4ade80}.er-logic-clock{stroke:#facc15}.er-logic-input{stroke:#22d3ee}.er-logic-probe{stroke:#e879f9}
.er-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px;color:var(--muted);font-size:13px;text-align:center;padding:20px}
.er-empty-plot{inset:auto;padding:12px 16px;line-height:1.45}
.er-empty-plot svg{flex-shrink:0}
.er-empty-static{position:static;min-height:160px;border:1px dashed var(--line2);border-radius:10px;line-height:1.5}
.er-table{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:12px}
.er-table th{text-align:left;color:var(--muted);font-weight:600;padding:6px 6px;border-bottom:1px solid var(--line);font-size:11.5px;white-space:nowrap}
.er-table td{padding:6px 6px;border-bottom:1px solid #18233d;color:#e2e8f0;white-space:nowrap;font-variant-numeric:tabular-nums}
.er-table td i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}
.er-table td small{color:var(--muted)}
.er-meters td:first-child{white-space:normal}
.er-gains{display:grid;gap:8px;margin-bottom:12px}
.er-gain{background:#111b31;border:1px solid var(--line);border-radius:9px;padding:8px 10px;display:grid;grid-template-columns:1fr auto;gap:2px 10px}
.er-gain span{color:var(--muted);font-size:12px}
.er-gain b{color:#fff;font-size:16px;grid-row:span 2;align-self:center}
.er-gain small{color:#cbd5e1;font-size:12px}
.er-truth th,.er-truth td{text-align:center}
.er-truth th.is-out{color:#fdba74}
.er-truth td.is-1{color:#4ade80;font-weight:700}
.er-truth td.is-out{background:rgba(249,115,22,.06)}
.er-bode-foot{font-size:12px;color:var(--muted);display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:4px}
.er-bode-foot b{color:#fff}
.er-chip{display:inline-flex;align-items:center;gap:5px;color:#e2e8f0}
.er-chip i{width:9px;height:9px;border-radius:2px;display:inline-block}

/* signal labs */
.sl-ctrl{overflow:auto;padding-bottom:14px}
.sl-ctrl .cl-pal-h{padding:12px 14px 6px;font-size:13.5px}
.sl-schemes{padding:0 12px 6px}
.sl-schemes small{display:block;color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:6px 0 4px}
.sl-schemes div div{display:flex;flex-wrap:wrap;gap:5px}
.sl-schemes button{border:1px solid var(--line);background:#111b31;color:#cbd5e1;border-radius:8px;padding:5px 9px;font-size:12px;font-weight:600;cursor:pointer}
.sl-schemes button.is-on{border-color:#f97316;background:rgba(249,115,22,.14);color:#fff}
.sl-num{display:block;padding:6px 14px}
.sl-num span{display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;margin-bottom:2px}
.sl-num span b{color:#fdba74;font-weight:700}
.sl-text{display:block;padding:6px 14px}
.sl-text span{display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px}
.sl-comp{margin:4px 10px 8px;border:1px solid var(--line);border-radius:10px;padding:6px 0;background:#0f1930}
.sl-comp .sl-num{padding:4px 10px}
.sl-comp-h{display:flex;gap:6px;padding:2px 10px 4px;align-items:center}
.sl-add{margin:0 12px 6px}
.sl-plots{padding:0 0 10px;overflow:auto}
.sl-plot-h{font-size:13px;font-weight:700;color:#fff;padding:12px 14px 4px}
.sl-plots .er-lanes{padding:0 10px}
.sl-formula{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:#fdba74;background:#1a1410;border:1px solid #4a2a12;border-radius:8px;padding:8px 10px}

/* modal + drawer */
.ece-modal-bg{position:fixed;inset:0;z-index:2500;background:rgba(2,6,23,.72);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:20px}
.ece-modal{width:min(560px,100%);max-height:86vh;overflow:auto;background:#0f172a;border:1px solid #2c3c5e;border-radius:16px;color:#e2e8f0;box-shadow:0 30px 80px -20px rgba(0,0,0,.7)}
.ece-modal.wide{width:min(820px,100%)}
.ece-modal-h{display:flex;align-items:center;gap:10px;padding:16px 18px;border-bottom:1px solid #22304d}
.ece-modal-h h4{margin:0;font-size:17px;color:#fff;font-weight:700}
.ece-modal-b{padding:16px 18px;font-size:13.5px;line-height:1.6;color:#cbd5e1}
.ece-modal-b h5{color:#fdba74;font-size:13px;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.4px}
.ece-modal-b ul{padding-left:18px;margin:0}
.ece-modal-f{display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid #22304d}
.ece-input{width:100%;background:#0b1326;border:1px solid #2c3c5e;color:#e2e8f0;border-radius:10px;padding:9px 11px;font-size:14px;outline:0}
.ece-input:focus{border-color:#f97316}
.ece-drawer{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);z-index:2600;background:#0d1528;border-left:1px solid #2c3c5e;display:flex;flex-direction:column;color:#e2e8f0;box-shadow:-20px 0 60px -20px rgba(0,0,0,.7)}
.ece-chat{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.ece-msg{max-width:88%;padding:9px 12px;border-radius:12px;font-size:13.5px;line-height:1.55;white-space:pre-wrap}
.ece-msg.user{align-self:flex-end;background:#1d4ed8;color:#fff;border-bottom-right-radius:4px}
.ece-msg.ai{align-self:flex-start;background:#16233f;border:1px solid #22304d;border-bottom-left-radius:4px}
.ece-sugg{display:flex;flex-wrap:wrap;gap:6px}
.ece-sugg button{border:1px solid #2c3c5e;background:#111b31;color:#cbd5e1;border-radius:999px;padding:5px 10px;font-size:12px;cursor:pointer;text-align:left}
.ece-sugg button:hover{border-color:#8b5cf6;color:#fff}
.ece-ask{display:flex;gap:8px;padding:12px;border-top:1px solid #22304d}
.ece-ask textarea{flex:1;resize:none;background:#0b1326;border:1px solid #2c3c5e;color:#e2e8f0;border-radius:10px;padding:8px 10px;font-size:13.5px;outline:0;font-family:inherit}

/* activities */
.ece-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
@media(max-width:900px){.ece-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ece-stat{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:14px 16px}
.ece-stat small{display:block;color:var(--muted);font-size:12px;font-weight:600}
.ece-stat b{font-size:26px;color:#fff;font-weight:800}
.ece-list{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.ece-row{display:grid;grid-template-columns:40px minmax(0,1.6fr) 1fr 1fr 110px auto;gap:12px;align-items:center;padding:12px 14px;border-bottom:1px solid #18233d;font-size:13.5px}
.ece-row:last-child{border-bottom:0}
.ece-row.head{color:var(--muted);font-size:12px;font-weight:600;background:#0d1528}
.ece-row b{color:#fff;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ece-row small{color:var(--muted)}
.ece-row-ico{width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center}
.ece-row-act{display:flex;gap:6px;justify-content:flex-end}
@media(max-width:900px){.ece-row{grid-template-columns:36px 1fr auto}.ece-row>:nth-child(3),.ece-row>:nth-child(4),.ece-row>:nth-child(5){display:none}}
.ece-empty{text-align:center;padding:50px 20px;color:var(--muted)}
.ece-empty b{display:block;color:#e2e8f0;font-size:16px;margin:10px 0 4px}
.ece-projects{background:#fff;border-radius:14px;padding:20px 22px;color:#0f172a}
.ece-soon-box{border:1px dashed var(--line2);border-radius:16px;padding:40px 20px;text-align:center;color:var(--muted);background:var(--panel)}
.ece-soon-box b{display:block;color:#fff;font-size:18px;margin:12px 0 6px}
.ece-soon-box ul{display:inline-block;text-align:left;margin:12px auto 0;line-height:1.8}
.ece-proj-ws{margin-top:4px}
.ece-proj-bar{display:flex;align-items:center;gap:10px;font-size:12.5px;color:#8ea0bf}
.ece-proj-bar .ok{color:#4ade80}
/* communication lab */
.cm-body{display:grid;grid-template-columns:250px minmax(0,1fr) 280px;min-height:640px}
.cm.is-full .cm-body{flex:1;overflow:auto}
.cm-list{border-right:1px solid var(--line);background:#0d1528;padding:12px 10px}
.cm-list-h{font-weight:700;font-size:15px;color:#fff;padding:2px 4px 10px}
.cm-list nav{display:flex;flex-direction:column;gap:6px}
.cm-list nav button{display:flex;align-items:center;gap:10px;text-align:left;border:1px solid rgba(148,163,184,.13);background:rgba(30,41,72,.45);color:#dbe4f3;border-radius:8px;padding:9px 11px;font-size:13px;font-weight:500;cursor:pointer;line-height:1.3;transition:.12s}
.cm-list nav button svg{flex-shrink:0;color:#94a3b8}
.cm-list nav button:hover{border-color:rgba(148,163,184,.32);background:rgba(30,41,72,.8)}
.cm-list nav button.is-on{background:linear-gradient(180deg,#fb923c,#f97316);border-color:#fb923c;color:#fff;font-weight:600;box-shadow:0 6px 16px -8px rgba(249,115,22,.8)}
.cm-list nav button.is-on svg{color:#fff}
.cm-main{min-width:0;display:flex;flex-direction:column}
.cm-tabs{display:flex;gap:6px;padding:12px 14px 10px;flex-wrap:wrap}
.cm-tabs button{border:1px solid var(--line);background:#121d35;color:#cbd5e1;border-radius:8px;padding:7px 20px;font-size:13px;font-weight:600;cursor:pointer}
.cm-tabs button:hover{color:#fff;border-color:var(--line2)}
.cm-tabs button.is-on{background:linear-gradient(180deg,#fb923c,#f97316);border-color:#fb923c;color:#fff}
.cm-pane{padding:0 14px 14px;min-width:0}
.cm-box{background:rgba(10,18,34,.7);border:1px solid rgba(148,163,184,.14);border-radius:12px;padding:10px 12px;margin-bottom:12px;min-width:0}
.cm-box-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.cm-box-h b{color:#fff;font-size:14px}.cm-box-h small{color:var(--muted);font-size:11.5px}
.cm-stale{display:flex;align-items:center;gap:8px;background:#2b2105;border:1px solid #713f12;color:#fde68a;border-radius:9px;padding:7px 10px;font-size:12.5px;margin-bottom:10px}
.cm-dg{width:100%;height:auto;display:block}
.cm-dg-ant{max-height:150px}
.cm-dg-l{fill:#e2e8f0;font-size:13px;font-weight:600}
.cm-dg-s{fill:#94a3b8;font-size:12px;font-style:italic}
.cm-dg-cap{fill:#64748b;font-size:10.5px;font-weight:700;letter-spacing:.8px;text-transform:uppercase}
.cm-dg-block{fill:#151f36;stroke:#334155;stroke-width:1.4}
.cm-dg-block.is-mod{fill:#1e1b4b;stroke:#6366f1;filter:drop-shadow(0 0 6px rgba(99,102,241,.55))}
.cm-dg-block.is-rx{fill:#042f2e;stroke:#14b8a6;filter:drop-shadow(0 0 6px rgba(20,184,166,.4))}
.cm-dg-block-t{fill:#fff;font-weight:700}
.cm-dg-wire{stroke:#cbd5e1;stroke-width:1.6;fill:none}
.cm-dg-glyphbox{fill:#060c19;stroke:#1f2b46}
.cm-glyph{fill:none;stroke-width:1.5;filter:drop-shadow(0 0 2px currentColor)}
.cm-dg-osc{fill:#1e1b4b;stroke:#a78bfa;stroke-width:1.4}
.cm-dg-osc-w{fill:none;stroke:#e9d5ff;stroke-width:1.5}
.cm-dg-wave{fill:none;stroke:#facc15;stroke-width:2.2;filter:drop-shadow(0 0 4px rgba(250,204,21,.6))}
.cm-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cm-card{background:#070e1c;border:1px solid #1c2a47;border-radius:10px;padding:8px 8px 6px;min-width:0}
.cm-card-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;font-size:12.5px}
.cm-card-h b{color:#e2e8f0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-card-h span{display:flex;gap:8px}
.cm-card-h i{font-style:normal;color:#94a3b8;font-size:11px;display:inline-flex;align-items:center;gap:4px}
.cm-card-h i::before{content:'';width:9px;height:3px;border-radius:2px;background:var(--c)}
.cm-card-plot{position:relative;overflow:hidden}
.cm-card-plot svg{display:block}
.cm-amp,.cm-span{position:absolute;font-style:normal;font-size:10px;color:#64748b;pointer-events:none}
.cm-amp{top:2px;left:6px}.cm-span{bottom:2px;right:6px}
.cm-grid{stroke:#142038;stroke-width:1}
.cm-zero{stroke:#25365a;stroke-dasharray:3 3}
.cm-trace{fill:none;stroke-width:1.5;filter:drop-shadow(0 0 3px currentColor)}
.cm-trace.is-dim{stroke-dasharray:4 3;filter:none;stroke-width:1.3}
.cm-row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.cm-row2 .cm-box{margin-bottom:12px}
.cm-row2 .cm-box .cm-card{border:0;background:transparent;padding:0}
.cm-seg{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.cm-seg button{border:0;background:transparent;color:#cbd5e1;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer}
.cm-seg button.is-on{background:#f97316;color:#fff}
.cm-ant{display:grid;grid-template-columns:minmax(260px,340px) minmax(0,1fr);gap:12px;align-items:start}
.cm-polar{width:100%;height:auto;display:block}
.cm-pol-t{fill:#7d8db0;font-size:9.5px}
.cm-pol-path{fill:rgba(250,204,21,.16);stroke:#facc15;stroke-width:2;filter:drop-shadow(0 0 4px rgba(250,204,21,.55))}
.cm-pol-ant{stroke:#fb923c;stroke-width:4;stroke-linecap:round}
.cm-doc{color:#cbd5e1;font-size:14px;line-height:1.65;max-width:900px}
.cm-doc h4{color:#fff;font-size:17px;margin:4px 0 8px}
.cm-doc h5{color:#fb923c;font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;margin:14px 0 6px}
.cm-doc p{margin:0 0 8px}
.cm-doc ol,.cm-doc ul{padding-left:20px;margin:0 0 8px}
.cm-muted{color:var(--muted);font-size:12.5px}
.cm-check{list-style:none;padding-left:0!important}
.cm-check li{display:flex;gap:8px;align-items:flex-start}
.cm-check li svg{color:#4ade80;flex-shrink:0;margin-top:4px}
.cm-report-h{display:flex;align-items:center;justify-content:space-between;gap:10px}
.cm-report-h div{display:flex;gap:6px}
.cm-report{white-space:pre-wrap;background:#060c19;border:1px solid #1f2b46;border-radius:10px;padding:14px 16px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.6;color:#dbe4f3;max-height:520px;overflow:auto;margin:8px 0}
.cm-params{border-left:1px solid var(--line);background:#0d1528}
.cm-params-h{font-weight:700;font-size:15px;color:#fff;padding:14px 14px 10px}
.cm-params-body{padding:0 14px 16px}
.cm-field{display:block;margin-bottom:12px}
.cm-field span{display:block;font-size:12px;color:#cbd5e1;margin-bottom:5px}
.cm-field input,.cm-field select{width:100%;background:#0a1222;border:1px solid #2c3c5e;border-radius:8px;padding:8px 11px;color:#fff;font-size:14px;outline:none}
.cm-field input:focus,.cm-field select:focus{border-color:#f97316;box-shadow:0 0 0 3px rgba(249,115,22,.18)}
.cm-field.is-bad input{border-color:#ef4444}
.cm-field small{display:block;color:#fca5a5;font-size:11px;margin-top:4px}
.cm-run{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:10px;padding:11px;font-weight:700;font-size:14px;color:#fff;cursor:pointer;background:linear-gradient(180deg,#fb923c,#f97316);box-shadow:0 8px 20px -10px rgba(249,115,22,.9)}
.cm-run:hover:not(:disabled){filter:brightness(1.08)}
.cm-run:disabled{opacity:.6;cursor:not-allowed}
.cm-run.is-stale{animation:cmPulse 1.6s ease-in-out infinite}
@keyframes cmPulse{0%,100%{box-shadow:0 0 0 0 rgba(249,115,22,.55)}50%{box-shadow:0 0 0 6px rgba(249,115,22,0)}}
.cm-hint{color:var(--muted);font-size:11.5px;margin:8px 0 0;line-height:1.5}
.cm-hint code{background:#16233f;border-radius:4px;padding:0 4px;color:#e2e8f0}
.cm-quick{margin-top:14px;background:#0a1222;border:1px solid #1c2a47;border-radius:10px;padding:10px}
.cm-quick-h{display:flex;align-items:center;gap:6px;color:#fff;font-weight:700;font-size:12.5px;margin-bottom:6px}
.cm-quick>div:not(.cm-quick-h){display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:4px 0;border-top:1px solid #16213a}
.cm-quick span{color:var(--muted)}.cm-quick b{color:#fff;text-align:right;font-weight:600}
.cm-cards2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
.cm-row2.has-pz{grid-template-columns:minmax(0,1fr) 270px}
.cm-row2.one{grid-template-columns:minmax(0,1fr)}
.cm-extra{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-top:6px}
.cm-extra .cm-box .cm-card{border:0;background:transparent;padding:0}
.cm-box>.cm-card{border:0;background:transparent;padding:0}
.cm-stem{stroke-width:1.4}
.cm-hl{fill:rgba(249,115,22,.16)}
.cm-pz{width:100%;max-width:250px;height:auto;display:block;margin:0 auto}
.cm-pz-unit{fill:none;stroke:#475569;stroke-dasharray:4 3;stroke-width:1.3}
.cm-pz-z{fill:none;stroke:#38bdf8;stroke-width:2}
.cm-pz-p line{stroke:#ef4444;stroke-width:2.4;stroke-linecap:round}
.cm-pz-key{display:flex;gap:12px;justify-content:center;font-size:11.5px;color:var(--muted);margin-top:4px}
.cm-pz-key .z{color:#38bdf8}.cm-pz-key .p{color:#f87171}
.cm-doc-wide{max-width:none}
.cm-code{counter-reset:ln;background:#060c19;border:1px solid #1f2b46;border-radius:10px;padding:12px 0;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.65;color:#dbe4f3;overflow:auto;max-height:560px;margin:10px 0}
.cm-code span{display:block;padding:0 16px 0 0;white-space:pre}
.cm-code span::before{counter-increment:ln;content:counter(ln);display:inline-block;width:38px;margin-right:14px;text-align:right;color:#475569;user-select:none}
.cm-conv-ctl{display:flex;align-items:center;gap:10px}
.cm-conv-ctl input{flex:1;accent-color:#f97316}
.cm-conv-ctl b{color:#fff;min-width:56px;text-align:right}
.cm-conv-eq{margin-top:8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;color:#cbd5e1;background:#060c19;border:1px solid #1f2b46;border-radius:8px;padding:8px 12px;overflow:auto;white-space:nowrap}
.cm-conv-eq em{font-style:normal;color:#facc15;font-weight:700}
.cm-comps{border-top:1px solid var(--line);padding-top:10px;margin:4px 0 12px}
.cm-comps-h{font-size:12px;color:#cbd5e1;margin-bottom:6px;font-weight:600}
.cm-comp{display:flex;gap:6px;align-items:center;margin-bottom:6px}
.cm-comp select{flex:1.1;min-width:0;background:#0a1222;border:1px solid #2c3c5e;border-radius:7px;padding:6px 4px;color:#fff;font-size:12px}
.cm-mini{flex:1;min-width:0;width:100%;background:#0a1222;border:1px solid #2c3c5e;border-radius:7px;padding:6px 7px;color:#fff;font-size:12.5px;outline:none}
.cm-mini:focus{border-color:#f97316}.cm-mini.is-bad{border-color:#ef4444}
.cm-preset{margin-top:6px;font-size:12.5px!important;padding:6px 9px!important}
.cm-field small.cm-ok{color:var(--muted)}
.cm-check-row{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#cbd5e1;margin:-2px 0 12px;cursor:pointer}
.cm-check-row input{accent-color:#f97316}
@media(max-width:1300px){.cm-extra{grid-template-columns:1fr}}
@media(max-width:860px){.cm-cards2,.cm-row2.has-pz{grid-template-columns:1fr}}
@media(max-width:1300px){.cm-body{grid-template-columns:220px minmax(0,1fr)}.cm-params{grid-column:1/-1;border-left:0;border-top:1px solid var(--line)}.cm-params-body{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:0 14px}.cm-run,.cm-hint,.cm-quick{grid-column:1/-1}}
@media(max-width:860px){.cm-body{grid-template-columns:1fr}.cm-list{border-right:0;border-bottom:1px solid var(--line)}.cm-list nav{flex-direction:row;overflow:auto}.cm-list nav button{white-space:nowrap}.cm-cards,.cm-row2,.cm-ant{grid-template-columns:1fr}}
/* ── Embedded Systems Lab ── */
.cm-body.em-body{grid-template-columns:250px minmax(0,1fr)}
@media(max-width:1300px){.cm-body.em-body{grid-template-columns:220px minmax(0,1fr)}}
@media(max-width:860px){.cm-body.em-body{grid-template-columns:1fr}}
.cl-live.is-err{color:#f87171}.cl-live.is-err i{background:#ef4444}
.em-tab-n{margin-left:6px;background:rgba(255,255,255,.16);border-radius:999px;padding:0 6px;font-size:10.5px}
.em-split{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(320px,1fr);gap:12px;align-items:start}
@media(max-width:1200px){.em-split{grid-template-columns:1fr}}
.em-col{min-width:0}
.em-boardbox{padding:8px 10px 10px}
.em-board{display:block;width:100%;height:auto;max-height:calc(100vh - 360px);min-height:260px;background:radial-gradient(600px 300px at 30% 30%,rgba(30,58,138,.18),transparent 70%);border-radius:10px}
.em-board .em-wire{fill:none;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round;opacity:.95}
.em-board .em-leg{stroke:#cbd5e1;stroke-width:2}
.em-board .em-leg.dim{stroke:#64748b}
.em-board .em-gnd{stroke:#334155;stroke-width:1.6;stroke-dasharray:3 3}
.em-board .em-dev-l{fill:#0f172a;font-size:10.5px;font-weight:700}
.em-board .em-chip-t{fill:#e5e7eb;font-size:8px;font-weight:700;letter-spacing:.5px}
.em-board .em-pin-t{fill:#e0f2f1;font-size:7px;font-weight:600}
.em-board .em-pcb-t{fill:#ccfbf1;font-size:7.5px;font-weight:700;letter-spacing:.4px}
.em-board .em-logo{fill:#f0fdfa;font-size:22px;font-weight:800;letter-spacing:1px}
.em-board .em-logo-s{fill:#ccfbf1;font-size:9px;font-weight:700;letter-spacing:3px}
.em-board .em-lcd-c{fill:#0b2502;font:700 14px ui-monospace,Menlo,Consolas,monospace}
.em-board .em-btn{cursor:pointer}
.em-board .em-btn:hover rect{stroke:#fbbf24}
.em-runbar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:8px}
.em-runbar .cl-btn-run{min-width:160px}
.em-stop{background:linear-gradient(180deg,#ef4444,#dc2626)!important;border-color:#dc2626!important;color:#fff!important;min-width:160px;justify-content:center}
.em-runbar .cl-btn-icon.is-on{color:#facc15;border-color:#a16207}
.em-speed{display:inline-flex;align-items:center;gap:7px;color:var(--muted);font-size:12.5px}
.em-speed select{background:#0b1220;color:#e2e8f0;border:1px solid var(--line2);border-radius:7px;padding:6px 8px;font-size:12.5px}
.em-inputs{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px 16px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
.em-in{display:flex;align-items:center;gap:10px;font-size:12.5px;color:#cbd5e1}
.em-in > span{flex-shrink:0;min-width:96px;color:var(--muted)}
.em-in input[type=range]{flex:1;min-width:80px;accent-color:#f97316}
.em-in b{min-width:62px;text-align:right;color:#fff;font-variant-numeric:tabular-nums}
.em-hold{user-select:none;touch-action:none;min-width:110px;justify-content:center}
.em-hold.is-on{background:#b91c1c;border-color:#ef4444;color:#fff}
.em-brief{padding:0}
.em-brief-h{display:flex;width:100%;align-items:center;justify-content:space-between;background:none;border:0;color:#fff;padding:10px 12px;cursor:pointer;font-size:14px}
.em-brief-b{padding:0 14px 12px;color:#cbd5e1;font-size:13px;line-height:1.6}
.em-brief-b p{margin:0 0 6px}.em-brief-b ol{margin:0;padding-left:20px}
.em-codebox{display:flex;flex-direction:column;min-width:0}
.em-ed{--lh:20px;display:flex;background:#060c19;border:1px solid #1f2b46;border-radius:10px;overflow:hidden;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:var(--lh)}
.em-ed-gut{flex-shrink:0;width:44px;overflow:hidden;padding:10px 0;background:#0a1224;border-right:1px solid #1a2540;color:#475569;text-align:right;user-select:none}
.em-ed-gut span{display:block;padding-right:10px;height:var(--lh)}
.em-ed-gut span.is-err{color:#fff;background:#b91c1c}
.em-ed-wrap{position:relative;flex:1;min-width:0}
.em-ed-pre,.em-ed-ta{position:absolute;inset:0;margin:0;padding:10px 14px;font:inherit;line-height:var(--lh);white-space:pre;tab-size:2;overflow:auto;border:0;letter-spacing:0;word-spacing:0}
.em-ed-pre{color:#dbe4f3;pointer-events:none;overflow:hidden}
.em-ed-ta{background:transparent;color:transparent;caret-color:#f8fafc;resize:none;outline:none;z-index:1}
.em-ed-ta::selection{background:rgba(59,130,246,.35);color:transparent}
.em-ed-errline{position:absolute;left:0;right:0;height:var(--lh);background:rgba(239,68,68,.18);border-left:3px solid #ef4444;pointer-events:none}
.em-ed .hk{color:#c084fc}.em-ed .ht{color:#38bdf8}.em-ed .hf{color:#fbbf24}.em-ed .hc{color:#64748b;font-style:italic}.em-ed .hs{color:#86efac}.em-ed .hn{color:#fb923c}.em-ed .hp{color:#f472b6}.em-ed .hx{color:#2dd4bf}
.em-err{display:flex;gap:10px;align-items:flex-start;margin-top:10px;background:rgba(127,29,29,.35);border:1px solid #b91c1c;color:#fecaca;border-radius:10px;padding:10px 12px;font-size:13px}
.em-err svg{flex-shrink:0;margin-top:2px;color:#f87171}
.em-err b{display:block;color:#fff;margin-bottom:2px}
.em-mini-serial{margin-top:10px;background:#060c19;border:1px solid #1f2b46;border-radius:10px;padding:8px 10px}
.em-mini-serial span{display:block;font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px}
.em-mini-serial pre{margin:0;font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#a7f3d0;white-space:pre-wrap;max-height:80px;overflow:hidden}
.em-codebar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.em-codebar .em-runbar{margin:0;justify-content:flex-start}
.em-grow{flex:1}
.em-clock{color:var(--muted);font-size:12.5px;font-variant-numeric:tabular-nums}
.em-check{display:inline-flex;align-items:center;gap:6px;color:#cbd5e1;font-size:12.5px}
.em-console{margin-top:10px;background:#060c19;border:1px solid #1f2b46;border-radius:10px;padding:10px 12px;font:12.5px/1.6 ui-monospace,Menlo,Consolas,monospace;color:#a7f3d0}
.em-console.is-err{color:#fecaca;border-color:#7f1d1d}
.em-console b{color:#fff}
.em-warn{display:flex;gap:7px;align-items:flex-start;color:#fcd34d;font:12.5px/1.5 Inter,system-ui,sans-serif;margin-top:6px}
.em-warn svg{flex-shrink:0;margin-top:3px}
.em-simgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
@media(max-width:1100px){.em-simgrid{grid-template-columns:1fr}}
.em-an{width:100%;overflow:hidden}
.em-an .em-an-l{fill:#fff;font-size:12px;font-weight:700}
.em-an .em-an-d{fill:#94a3b8;font-size:11px}
.em-pins td:first-child{font-weight:700;color:#fff}
.em-hi{color:#4ade80;font-weight:700}
.em-meas{margin:0;padding-left:18px;color:#e2e8f0;font-size:13px;line-height:1.7}
.em-lcdtxt{margin:0;background:#a3e635;color:#0b2502;border-radius:6px;padding:8px 10px;font:700 14px/1.4 ui-monospace,Menlo,Consolas,monospace;display:inline-block;white-space:pre}
.em-send{display:flex;gap:8px;margin-bottom:10px}
.em-send input{flex:1;min-width:0;background:#0b1220;color:#e2e8f0;border:1px solid var(--line2);border-radius:8px;padding:8px 12px;font:13px ui-monospace,Menlo,Consolas,monospace}
.em-send select{background:#0b1220;color:#e2e8f0;border:1px solid var(--line2);border-radius:8px;padding:6px 8px;font-size:12.5px}
.em-serial{margin:0;min-height:320px;height:calc(100vh - 330px);max-height:640px;overflow:auto;background:#060c19;border:1px solid #1f2b46;border-radius:10px;padding:12px 14px;font:13px/1.55 ui-monospace,Menlo,Consolas,monospace;color:#a7f3d0;white-space:pre-wrap;word-break:break-word}
/* ── Communication Lab workbench ── */
.cw .cl-live{white-space:nowrap}
.cw-body{display:flex;flex-direction:column;min-width:0}
.ece-labwin-body .cw:not(.is-full) .cw-body{min-height:max(540px,calc(100vh - 100px))}
.cw.is-full .cw-body{flex:1;overflow:auto}
.cw-top{display:flex;align-items:flex-start;gap:10px;padding:12px 14px 4px;min-width:0}
.cw-expmenu{position:relative;flex-shrink:0}
.cw-expbtn{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line2);background:#121d35;color:#fff;border-radius:9px;padding:8px 12px;font-size:13px;font-weight:700;cursor:pointer}
.cw-expbtn small{background:rgba(148,163,184,.18);border-radius:999px;padding:1px 7px;font-size:11px;color:#e2e8f0}
.cw-expbtn:hover{border-color:#fb923c}
.cw-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:30;width:320px;max-height:420px;overflow:auto;background:#0f172a;border:1px solid var(--line2);border-radius:12px;padding:6px;box-shadow:0 18px 40px -12px rgba(0,0,0,.7)}
.cw-menu button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;text-align:left;border:0;background:transparent;color:#e2e8f0;border-radius:8px;padding:8px 10px;cursor:pointer}
.cw-menu button b{font-size:13px;font-weight:600}.cw-menu button span{font-size:11.5px;color:var(--muted)}
.cw-menu button:hover{background:rgba(148,163,184,.1)}
.cw-menu button.is-on{background:rgba(249,115,22,.16)}.cw-menu button.is-on b{color:#fdba74}
.cw-chips{display:flex;flex-wrap:wrap;gap:6px;min-width:0;flex:1}
.cl-exps{align-items:center;padding:10px 14px;border-bottom:1px solid rgba(148,163,184,.1)}
.cl-exp-chips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin;scrollbar-color:#334155 transparent}
.cl-exp-chips::-webkit-scrollbar{height:6px}.cl-exp-chips::-webkit-scrollbar-thumb{background:#334155;border-radius:3px}
.cw-chip.is-free{cursor:default;border-style:dashed;color:#94a3b8;background:transparent}
.cl-exp-lv{padding:8px 10px 4px;font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
.eb .cw-chip{padding:5px 11px;font-size:12px}
.cw-chip{flex-shrink:0;border:1px solid rgba(148,163,184,.2);background:rgba(30,41,72,.5);color:#cbd5e1;border-radius:999px;padding:6px 13px;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.cw-chip:hover{border-color:rgba(148,163,184,.45);color:#fff}
.cw-chip.is-on{background:linear-gradient(180deg,#fb923c,#f97316);border-color:#fb923c;color:#fff;box-shadow:0 6px 16px -8px rgba(249,115,22,.8)}
.cw-tabs{padding-top:8px}
.cw-grid{display:grid;grid-template-columns:232px minmax(0,1fr) 272px;grid-template-rows:max(440px,calc(100vh - 430px)) auto;gap:12px;padding:0 14px 14px;min-width:0}
.cw-lib{grid-row:1 / span 2;background:#0d1528;border:1px solid rgba(148,163,184,.14);border-radius:12px;display:flex;flex-direction:column;min-height:0;contain:size}
.cw-panel-h{font-weight:700;font-size:14px;color:#fff;padding:12px 12px 8px}
.cw-search{display:flex;align-items:center;gap:7px;margin:0 10px 8px;background:#0a1222;border:1px solid #2c3c5e;border-radius:8px;padding:0 9px;color:var(--muted)}
.cw-search:focus-within{border-color:#f97316}
.cw-search input{flex:1;min-width:0;background:transparent;border:0;outline:none;color:#fff;font-size:13px;padding:7px 0}
.cw-lib-list{overflow:auto;padding:0 8px 10px;flex:1}
.cw-cat{margin-bottom:4px}
.cw-cat-h{display:flex;align-items:center;gap:6px;width:100%;border:0;background:transparent;color:#e2e8f0;font-size:12.5px;font-weight:700;padding:7px 4px;cursor:pointer;text-align:left}
.cw-cat-h span{flex:1}.cw-cat-h small{color:var(--muted);font-weight:600}
.cw-cat-h:hover{color:#fff}
.cw-item{display:flex;align-items:center;gap:9px;width:100%;text-align:left;border:1px solid rgba(148,163,184,.12);background:rgba(30,41,72,.4);color:#dbe4f3;border-radius:8px;padding:7px 9px;margin:0 0 5px 0;font-size:12.5px;cursor:grab}
.cw-item i{width:9px;height:9px;border-radius:3px;background:var(--c);box-shadow:0 0 8px var(--c);flex-shrink:0}
.cw-item:hover:not(:disabled){border-color:color-mix(in srgb,var(--c) 60%,transparent);background:rgba(30,41,72,.8);color:#fff}
.cw-item:active{cursor:grabbing}
.cw-item:disabled{cursor:default;opacity:.6}
.cw-canvas{background:rgba(10,18,34,.7);border:1px solid rgba(148,163,184,.14);border-radius:12px;min-width:0;min-height:0;overflow:hidden;display:flex;flex-direction:column}
.cw-canvas-h{display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid rgba(148,163,184,.12);flex-wrap:wrap}
.cw-canvas-h > b{color:#fff;font-size:13.5px;margin-right:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.cw-toolbar{display:flex;align-items:center;gap:2px;background:#0a1222;border:1px solid var(--line);border-radius:9px;padding:3px}
.cw-toolbar i{width:1px;height:18px;background:var(--line);margin:0 3px}
.cw-tool{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;background:transparent;color:#cbd5e1;border-radius:6px;cursor:pointer}
.cw-tool:hover:not(:disabled){background:rgba(148,163,184,.14);color:#fff}
.cw-tool.is-on,.cw-tool.is-on:hover:not(:disabled),.cw-toolbar .cw-tool.is-on{background:rgba(249,115,22,.15);color:#fdba74;box-shadow:inset 0 0 0 1px rgba(249,115,22,.45)}
.cw-tool:disabled{opacity:.35;cursor:default}
.cw-zoom{font-size:11px;color:var(--muted);min-width:36px;text-align:center;font-variant-numeric:tabular-nums}
.cw-canvas-acts{display:flex;gap:6px}
.cw-stage{position:relative;outline:none;background:#070d1b;flex:1;min-height:0;overflow:hidden}
.cw-stage:focus-visible{box-shadow:inset 0 0 0 2px rgba(249,115,22,.5)}
.cw-stage svg{display:block;touch-action:none;user-select:none}
.cw-stage.tool-pan svg{cursor:grab}
.cw-stage.is-wiring svg{cursor:crosshair}
.cw-b{cursor:move}
.cw-stage.tool-pan .cw-b{cursor:grab}
.cw-b-bg{fill:#111b31;stroke:color-mix(in srgb,var(--c) 55%,#334155);stroke-width:1.4;filter:drop-shadow(0 0 6px color-mix(in srgb,var(--c) 22%,transparent))}
.cw-b-bar{fill:var(--c);opacity:.9}
.cw-b:hover .cw-b-bg{stroke:var(--c)}
.cw-b.is-sel .cw-b-bg{stroke:#fb923c;stroke-width:2.2;filter:drop-shadow(0 0 8px rgba(249,115,22,.55))}
.cw-b.is-err .cw-b-bg{stroke:#ef4444;stroke-dasharray:5 3}
.cw-b-t{fill:#f1f5f9;font-size:13px;font-weight:700;pointer-events:none}
.cw-b.cat-src .cw-b-t{font-size:11.5px}
.cw-b-sym{fill:#94a3b8;font-size:11.5px;font-style:italic;pointer-events:none}
.cw-b-glyph{fill:#060c19;stroke:#1f2b46}
.cw-b-idle{fill:none;stroke:var(--c);stroke-width:1.4;opacity:.5}
.cw-b-errdot{fill:#ef4444}
.cw-b-errt{fill:#fff;font-size:11px;font-weight:800;pointer-events:none}
.cw-port{cursor:crosshair}
.cw-port-hit{fill:transparent}
.cw-port-dot{fill:#0b1222;stroke:var(--c);stroke-width:2}
.cw-port.is-out .cw-port-dot{fill:var(--c)}
.cw-port.is-in.is-used .cw-port-dot{fill:color-mix(in srgb,var(--c) 70%,#0b1222)}
.cw-port:hover .cw-port-dot,.cw-port.is-hot .cw-port-dot{stroke:#fb923c;fill:#fb923c;r:7}
.cw-stage.is-wiring .cw-port.is-in .cw-port-dot{stroke:#fdba74;stroke-width:2.4}
.cw-port-l{fill:#94a3b8;font-size:10px;pointer-events:none}
.cw-wire{cursor:pointer}
.cw-wire-hit{fill:none;stroke:transparent;stroke-width:12}
.cw-wire-line{fill:none;stroke-width:2;opacity:.9}
.cw-wire:hover .cw-wire-line{stroke-width:2.8}
.cw-wire.is-sel .cw-wire-line{stroke-width:3;filter:drop-shadow(0 0 4px rgba(249,115,22,.7))}
.cw-wire-draft{fill:none;stroke:#fb923c;stroke-width:2;stroke-dasharray:6 4;pointer-events:none}
.cw-marquee{fill:rgba(249,115,22,.08);stroke:#fb923c;stroke-dasharray:4 3;pointer-events:none}
.cw-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;pointer-events:none;padding:20px}
.cw-empty b{color:#fff;font-size:15px}.cw-empty span{color:var(--muted);font-size:13px;max-width:440px;line-height:1.5}
.cw-hint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);background:rgba(15,23,42,.92);border:1px solid #fb923c;color:#fde68a;border-radius:999px;padding:4px 12px;font-size:12px;pointer-events:none}
.cw-params{background:#0d1528;border:1px solid rgba(148,163,184,.14);border-radius:12px;min-width:0;min-height:0;display:flex;flex-direction:column;contain:size}
.cw-params-body{padding:0 12px 12px;overflow:auto}
.cw-selhead{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.cw-selhead i{width:10px;height:10px;border-radius:3px;background:var(--c);box-shadow:0 0 8px var(--c)}
.cw-selhead b{color:#fff;font-size:13.5px;flex:1}
.cw-selhead button{border:1px solid var(--line2);background:transparent;color:#cbd5e1;border-radius:6px;font-size:11px;padding:2px 8px;cursor:pointer}
.cw-desc{color:var(--muted);font-size:12px;line-height:1.45;margin:0 0 10px}
.cw-pgroup{margin-bottom:4px}
.cw-pgroup-h{display:flex;align-items:center;gap:7px;border:0;background:transparent;color:#e2e8f0;font-size:12px;font-weight:700;padding:2px 0 6px;cursor:pointer}
.cw-pgroup-h i{width:8px;height:8px;border-radius:2px;background:var(--c)}
.cw-pgroup-h:hover{color:#fdba74}
.cw-params .cm-field{margin-bottom:9px}
.cw-params .cm-field input,.cw-params .cm-field select{padding:7px 10px;font-size:13px}
.cw-del{margin:2px 0 10px;color:#fca5a5}
.cw-steps{margin-top:12px;border-top:1px solid var(--line);padding-top:8px}
.cw-steps-h{display:flex;align-items:center;gap:7px;width:100%;border:0;background:transparent;color:#e2e8f0;font-size:12.5px;font-weight:700;cursor:pointer;padding:2px 0}
.cw-steps-h small{margin-left:auto;color:#fdba74;font-weight:700}
.cw-steps ul,.cw-steplist{list-style:none;padding:0!important;margin:6px 0 0}
.cw-steps li,.cw-steplist li{display:flex;gap:7px;align-items:flex-start;font-size:12px;color:#94a3b8;padding:3px 0;line-height:1.4}
.cw-steplist li{font-size:13.5px}
.cw-steps li svg,.cw-steplist li svg{flex-shrink:0;margin-top:2px}
.cw-steps li.is-done,.cw-steplist li.is-done{color:#cbd5e1}
.cw-steps li.is-done svg,.cw-steplist li.is-done svg{color:#4ade80}
.cw-results{grid-column:2 / span 2;background:rgba(10,18,34,.7);border:1px solid rgba(148,163,184,.14);border-radius:12px;padding:10px 12px;min-width:0}
.cw-results-h{display:flex;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.cw-results-h > b{color:#fff;font-size:14px}
.cw-rtabs{display:flex;gap:4px;margin-right:auto;flex-wrap:wrap}
.cw-rtabs button{border:1px solid transparent;background:transparent;color:#a8b5cc;border-radius:7px;padding:5px 11px;font-size:12.5px;font-weight:600;cursor:pointer}
.cw-rtabs button:hover{color:#fff;background:rgba(148,163,184,.08)}
.cw-rtabs button.is-on{color:#fff;background:#16233f;border-color:#2c3c5e;box-shadow:inset 0 -2px 0 #f97316}
.cw-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}
.cw-specs{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:10px}
.cw-none{color:var(--muted);font-size:13px;padding:26px 10px;text-align:center;border:1px dashed var(--line2);border-radius:10px}
.cw-errs{margin-bottom:4px}
.cw-constwrap{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.cw-const{width:260px;height:260px;flex-shrink:0}
.cw-const-bg{fill:#070e1c;stroke:#1c2a47}
.cw-const-ax{stroke:#3b4d72;stroke-width:1.2}
.cw-const-ideal{fill:none;stroke:#fb923c;stroke-width:1.6;stroke-dasharray:3 2}
.cw-const-pt{fill:#facc15;filter:drop-shadow(0 0 3px rgba(250,204,21,.7));opacity:.9}
.cw-constinfo{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted);max-width:420px;line-height:1.5}
.cw-constinfo b{color:#fff}
.cw-meas .er-table td:first-child{white-space:normal;color:#cbd5e1}
.cw-info{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.cw-info > div{display:flex;flex-direction:column;gap:2px;background:#0b1426;border:1px solid #1f2b46;border-radius:9px;padding:6px 12px;min-width:92px}
.cw-info span{font-size:11px;color:var(--muted)}.cw-info b{font-size:13.5px;color:#fff;font-variant-numeric:tabular-nums}
.cw-info .cw-verdict{flex-direction:row;align-items:center;gap:7px;margin-left:auto}
.cw-verdict.is-ok{border-color:#166534;background:#05231a;color:#4ade80}.cw-verdict.is-ok b{color:#bbf7d0}
.cw-verdict.is-bad{border-color:#713f12;background:#2b2105;color:#facc15}.cw-verdict.is-bad b{color:#fde68a}
.cw-obs{max-width:1000px}
.cw-obs-t td{white-space:normal}
.cw-obs-t input{width:130px;background:#0a1222;border:1px solid #2c3c5e;border-radius:7px;padding:5px 8px;color:#fff;font-size:13px;outline:none}
.cw-obs-t input:focus{border-color:#f97316}
.cw-obs-t td.is-ok{color:#4ade80;font-weight:700}.cw-obs-t td.is-bad{color:#fca5a5;font-weight:700}
.cw-warnic{color:#facc15!important}
.cw-ant{display:grid;grid-template-columns:minmax(0,1fr) 272px;gap:12px;padding:0 14px 14px}
@media(max-width:1250px){.cw-grid{grid-template-columns:210px minmax(0,1fr);grid-template-rows:460px 420px auto}.cw-params{grid-column:2}.cw-lib{grid-row:1 / span 2}.cw-results{grid-column:1 / span 2}}
@media(max-width:820px){.cw-grid,.cw-ant{grid-template-columns:1fr}.cw-grid{grid-template-rows:280px 440px 420px auto}.cw-lib{grid-row:auto}.cw-params{grid-column:auto}.cw-results{grid-column:auto}}
/* Signal Processing workbench (dl) */
.cw-note-l{stroke:#a78bfa;stroke-width:1.3;stroke-dasharray:3 3}
.cw-note-bg{fill:rgba(46,28,84,.92);stroke:#8b5cf6;stroke-width:1.2}
.cw-note-t{fill:#ede9fe;font-size:12px;font-weight:700}
.cw-note-s{fill:#c4b5fd;font-size:11px;font-family:ui-monospace,Consolas,monospace}
.dl:not(.eb) .cw-grid{grid-template-rows:max(380px,calc(100vh - 610px)) auto}
.dl .cw-grid.no-lib{grid-template-columns:minmax(0,1fr) 272px}
.dl .cw-grid.no-lib .cw-results{grid-column:1 / span 2}
.dl-panel-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.dl-panel-h > span{display:flex;align-items:center;gap:7px}
.dl-panel-h button{border:0;background:transparent;color:var(--muted);cursor:pointer;padding:2px;border-radius:6px;display:grid;place-items:center}
.dl-panel-h button:hover{color:#fff;background:rgba(148,163,184,.12)}
.dl-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:2px 2px 8px}
.dl-tile{display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid rgba(148,163,184,.14);background:rgba(30,41,72,.45);color:#cbd5e1;border-radius:9px;padding:8px 3px 6px;font-size:10.5px;line-height:1.2;text-align:center;cursor:grab;min-width:0}
.dl-tile span{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.dl-tile:hover:not(:disabled){border-color:color-mix(in srgb,var(--c) 65%,transparent);background:rgba(30,41,72,.85);color:#fff;box-shadow:0 0 14px -6px var(--c)}
.dl-tile:active{cursor:grabbing}.dl-tile:disabled{cursor:default;opacity:.6}
.dl-ti{width:34px;height:22px;fill:none;stroke:var(--c);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 3px color-mix(in srgb,var(--c) 55%,transparent))}
.dl-ti circle{fill:var(--c);stroke:none}.dl-ti .dl-ti-bar{fill:var(--c);stroke:none}
.dl-ti .dl-ti-t{fill:var(--c);stroke:none;font-weight:700;font-family:inherit}
.dl-tabs button{display:inline-flex;align-items:center;gap:7px}
.dl-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px}
.dl-charts-2{grid-template-columns:repeat(auto-fit,minmax(380px,1fr))}
.dl-chart{background:#070d1a;border:1px solid #1f2b46;border-radius:10px;padding:8px 10px 6px;min-width:0}
.dl-chart-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px;font-size:12.5px}
.dl-chart-h b{color:#fff;font-weight:700}
.dl-chart-h span{font-size:11px;color:var(--muted);display:inline-flex;align-items:center;gap:10px;margin-left:auto}
.dl-chart-h span i{font-style:normal;display:inline-flex;align-items:center;gap:5px}
.dl-chart-h span i::before{content:"";width:12px;height:3px;border-radius:2px;background:var(--c)}
.dl-chart svg{display:block;width:100%}
.dl-dim{opacity:.4}
.dl-dot{fill:#facc15;stroke:#070d1a;stroke-width:2}
.dl-dot-l{fill:#fde68a;font-size:11px;font-weight:700}
.dl-pz{display:flex;flex-direction:column;align-items:center}
.dl-pz svg{max-width:240px}
.dl-pz small{color:var(--muted);font-size:11.5px;margin-top:4px}
.dl-coefs{display:flex;flex-direction:column;gap:12px}
.dl-coef .er-table td{font-variant-numeric:tabular-nums;font-family:ui-monospace,Consolas,monospace;font-size:12px}
.dl-coef-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:4px;margin:8px 0;max-height:220px;overflow:auto}
.dl-coef-grid span{background:#0b1426;border:1px solid #1f2b46;border-radius:6px;padding:4px 8px;font-size:12px;color:#e2e8f0;font-family:ui-monospace,Consolas,monospace;display:flex;justify-content:space-between;gap:6px}
.dl-coef-grid i{font-style:normal;color:var(--muted)}
.dl-log{margin-top:12px}
.dl-info{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.dl-info > div{display:flex;align-items:center;gap:10px;background:#0b1426;border:1px solid #1f2b46;border-radius:10px;padding:8px 14px;min-width:120px;flex:1 1 140px;color:#64748b}
.dl-info span{display:flex;flex-direction:column;gap:2px}
.dl-info small{font-size:11px;color:var(--muted)}.dl-info b{font-size:14px;color:#fff;font-variant-numeric:tabular-nums}
.dl-info > div.is-hl{background:linear-gradient(135deg,rgba(124,58,237,.35),rgba(91,33,182,.25));border-color:#8b5cf6;color:#c4b5fd;box-shadow:0 0 18px -8px #8b5cf6}
.dl-info > div.is-hl small{color:#ddd6fe}
@media(max-width:1250px){.dl .cw-grid.no-lib{grid-template-columns:minmax(0,1fr)}.dl .cw-grid.no-lib .cw-params{grid-column:1}.dl .cw-grid.no-lib .cw-results{grid-column:1}}
/* IoT workbench (iot) */
.iot-grid{display:grid;grid-template-columns:220px minmax(0,1fr) 340px;grid-template-rows:auto auto;gap:12px;padding:0 14px 14px;min-width:0}
.iot-grid .cw-lib{grid-row:1 / span 2}
.iot-grid.no-lib{grid-template-columns:minmax(0,1fr) 340px}
.iot-right{display:flex;flex-direction:column;gap:12px;min-width:0}
.iot-bottom{grid-column:2 / span 2;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(220px,.8fr) minmax(240px,1fr);gap:12px;min-width:0}
.iot-grid.no-lib .iot-bottom{grid-column:1 / span 2}
.iot-tiles-2{grid-template-columns:repeat(2,minmax(0,1fr))}
.iot-canvas{min-height:0}
.iot-stage{position:relative;background:radial-gradient(700px 360px at 50% 40%,rgba(30,58,138,.22),transparent 70%)}
.iot-board{display:block;width:100%;height:auto;max-height:calc(100vh - 420px);min-height:300px}
.iot-board .iot-wire{fill:none;stroke-width:2.4;stroke-linejoin:round;opacity:.92}
.iot-board .iot-chip{fill:#0f172a;font-size:17px;font-weight:800;letter-spacing:1px}
.iot-board .iot-chip-w{fill:#f0fdfa;font-size:22px}
.iot-board .iot-pin{fill:#94a3b8;font-size:7.5px;font-weight:700}
.iot-board .iot-tiny{fill:#e2e8f0;font-size:6.5px;font-weight:700}
.iot-board .iot-oled{fill:#22d3ee;font:700 7.5px ui-monospace,Consolas,monospace}
.iot-board .iot-tag{fill:rgba(15,23,42,.92);stroke:#475569}
.iot-board .iot-tag-t{fill:#e2e8f0;font-size:10.5px;font-weight:700}
.iot-board .iot-term{fill:#f8fafc;stroke:#334155}
.iot-board .iot-dev{cursor:pointer}
.iot-board .iot-dev-hit{fill:transparent;stroke:transparent;stroke-width:2;stroke-dasharray:5 4}
.iot-board .iot-dev:hover .iot-dev-hit{stroke:rgba(251,146,60,.5)}
.iot-board .iot-dev.is-sel .iot-dev-hit{stroke:#fb923c;fill:rgba(249,115,22,.06)}
.iot-glow{filter:drop-shadow(0 0 8px #fde047) drop-shadow(0 0 16px rgba(253,224,71,.6))}
.iot-pulse{animation:iot-pulse 1s ease-in-out infinite}
@keyframes iot-pulse{50%{opacity:.25}}
.iot-spin{animation:iot-spin .6s linear infinite;transform-box:fill-box;transform-origin:center}
@keyframes iot-spin{to{transform:rotate(360deg)}}
.iot-wifi path,.iot-wifi circle{stroke:#475569;fill:none}.iot-wifi circle{fill:#475569;stroke:none}
.iot-wifi.is-up path{stroke:#22d3ee;filter:drop-shadow(0 0 4px #22d3ee)}.iot-wifi.is-up circle{fill:#22d3ee}
.iot-wifi.is-half path,.iot-wifi.is-conn path{stroke:#facc15}.iot-wifi.is-half circle,.iot-wifi.is-conn circle{fill:#facc15}
.iot-wifi.is-conn{animation:iot-pulse 1s infinite}
.iot-wifi.is-fail path{stroke:#ef4444}.iot-wifi.is-fail circle{fill:#ef4444}
.iot-wifi.is-none{color:#64748b}
.iot-insp{position:absolute;top:10px;right:10px;width:250px;max-height:calc(100% - 20px);overflow:auto;background:rgba(13,21,40,.97);border:1px solid #334155;border-radius:12px;padding:10px 12px;box-shadow:0 12px 30px -10px rgba(0,0,0,.7);z-index:2}
.iot-insp-h{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
.iot-insp-h b{color:#fff;font-size:13.5px}.iot-insp-h small{color:var(--muted);font-size:11px;flex:1}
.iot-insp-h button{border:0;background:transparent;color:var(--muted);cursor:pointer}
.iot-bad{color:#fca5a5!important}
.iot-rule{display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#0a1222;border:1px solid var(--line);border-radius:9px;padding:8px;margin-bottom:9px;font-size:12px;color:#cbd5e1}
.iot-rule > span{width:100%;font-weight:600}
.iot-rule select,.iot-rule input{background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:7px;padding:4px 6px;font-size:12.5px;min-width:0}
.iot-rule input{width:64px}.iot-rule em{font-style:normal;color:var(--muted)}
.iot-rule label{display:flex;align-items:center;gap:6px;width:100%}
.iot-rule label span{flex:1;color:var(--muted)}
.iot-runbar{display:flex;align-items:center;justify-content:center;gap:10px;padding:8px 10px;flex-wrap:wrap;border-top:1px solid rgba(148,163,184,.1)}
.iot-runbar .cl-btn{min-width:120px;justify-content:center}
.iot-run{background:linear-gradient(180deg,#22c55e,#16a34a)!important;border-color:#16a34a!important;color:#fff!important;min-width:170px!important}
.iot-run:disabled{opacity:.55}
.iot-hint{display:inline-flex;align-items:center;gap:5px;color:#fde68a;font-size:12px}
.iot-env{display:flex;flex-wrap:wrap;gap:8px 18px;padding:8px 14px 12px;border-top:1px solid rgba(148,163,184,.1)}
.iot-env label{display:flex;flex-direction:column;gap:3px;min-width:150px;flex:1;font-size:11.5px;color:var(--muted)}
.iot-env label span{display:flex;justify-content:space-between}.iot-env label b{color:#fff;font-variant-numeric:tabular-nums}
.iot-env input[type=range]{accent-color:#22d3ee}
.iot-env-b{display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--muted)}
.iot-env-b select{background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:7px;padding:4px 6px;font-size:12px}
.iot-panel{background:rgba(10,18,34,.7);border:1px solid rgba(148,163,184,.14);border-radius:12px;padding:10px 12px;min-width:0;display:flex;flex-direction:column}
.iot-panel-h{display:flex;align-items:center;gap:8px;margin-bottom:8px;min-width:0}
.iot-panel-h > b{color:#fff;font-size:13.5px;display:inline-flex;align-items:center;gap:6px;margin-right:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.iot-lang{font-size:11px;color:#cbd5e1;border:1px solid var(--line2);border-radius:6px;padding:2px 7px;background:#0b1326;white-space:nowrap}
.iot-code{margin:0;overflow:auto;background:#060c19;border:1px solid #1f2b46;border-radius:9px;padding:8px 0;font:12px/1.55 ui-monospace,Menlo,Consolas,monospace;color:#dbe4f3}
.iot-code div{display:flex;white-space:pre}.iot-code i{flex-shrink:0;width:34px;padding-right:10px;text-align:right;color:#475569;font-style:normal;user-select:none}
.iot-code .hk{color:#c084fc}.iot-code .ht{color:#38bdf8}.iot-code .hf{color:#fbbf24}.iot-code .hc{color:#64748b;font-style:italic}.iot-code .hs{color:#86efac}.iot-code .hn{color:#fb923c}.iot-code .hp{color:#f472b6}.iot-code .hx{color:#2dd4bf}
.iot-codep.is-big .iot-code{font-size:13px}
.iot-code div.is-exec{background:linear-gradient(90deg,rgba(255,122,26,.28),rgba(255,122,26,.06));box-shadow:inset 3px 0 0 #ff7a1a}
.iot-code div.is-exec i{color:#ff7a1a;font-weight:800}
.iot-code div.is-exec.is-bad{background:linear-gradient(90deg,rgba(239,68,68,.3),rgba(239,68,68,.06));box-shadow:inset 3px 0 0 #ef4444}
.iot-code div.is-exec.is-bad i{color:#ef4444}
.iot-board .iot-pkt-t{font:700 10px ui-monospace,Menlo,Consolas,monospace}
.iot-board .iot-cpu{filter:drop-shadow(0 0 6px rgba(255,122,26,.9))}
.iot-board .iot-cloud rect{fill:#0b1220;stroke:#334155;stroke-width:1.5}
.iot-board .iot-cloud svg{color:#64748b}
.iot-board .iot-cloud.is-up rect{stroke:#4ade80}.iot-board .iot-cloud.is-up svg{color:#4ade80}
.iot-board .iot-cloud.is-busy rect{stroke:#f472b6;filter:drop-shadow(0 0 6px rgba(244,114,182,.7))}
.iot-board .iot-cloud-t{fill:#e2e8f0;font:700 10.5px system-ui,sans-serif}
.iot-board .iot-cloud-s{fill:#94a3b8;font:600 9px ui-monospace,Menlo,Consolas,monospace}
.iot-board .iot-air{fill:none;stroke:#334155;stroke-width:1.6;stroke-dasharray:4 5}
.iot-board .iot-air.is-up{stroke:rgba(74,222,128,.55);animation:iotAir 1s linear infinite}
@keyframes iotAir{to{stroke-dashoffset:-18}}
.iot-exec{border-top:1px solid rgba(148,163,184,.1);padding:10px 14px;display:flex;flex-direction:column;gap:8px}
.iot-pipe{display:flex;align-items:center;flex-wrap:wrap;gap:4px}
.iot-pipe-i{display:inline-flex;align-items:center;gap:4px}
.iot-pipe-arr{font-style:normal;color:#334155;font-weight:800;transition:color .2s}
.iot-pipe-arr.is-on{color:#ff7a1a}
.iot-stg{display:inline-flex;flex-direction:column;align-items:center;min-width:92px;padding:5px 10px;border-radius:9px;border:1px solid rgba(148,163,184,.2);background:rgba(15,23,42,.7);color:#94a3b8;font-size:12.5px;line-height:1.2;transition:all .2s}
.iot-stg small{font-size:10px;font-weight:500;color:#64748b;font-family:ui-monospace,Menlo,Consolas,monospace}
.iot-stg.is-on{color:#fff;border-color:#ff7a1a;background:rgba(255,122,26,.18);box-shadow:0 0 0 3px rgba(255,122,26,.12)}
.iot-stg.is-on small{color:#ffb070}
.iot-stg.is-bad{border-color:#ef4444;background:rgba(239,68,68,.16)}
.iot-exec-now{display:flex;align-items:center;gap:8px;font-size:13px;color:#e2e8f0;font-weight:600;min-height:20px}
.iot-exec-now.is-bad{color:#fca5a5}
.iot-exec-now em,.iot-exec-log em{flex:none;width:8px;height:8px;border-radius:50%}
.iot-exec-now code,.iot-exec-log code{flex:none;color:#64748b;font-size:11.5px}
.iot-exec-log{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px}
.iot-exec-log li{display:flex;align-items:center;gap:8px;font-size:12px;color:#94a3b8}
.iot-exec-log li.is-bad{color:#fca5a5}
.iot-codepage .cm-muted{margin:0 0 10px}
.iot-serial{margin:0;overflow:auto;background:#060c19;border:1px solid #1f2b46;border-radius:9px;padding:8px 10px;font:12px/1.55 ui-monospace,Menlo,Consolas,monospace;color:#a7f3d0;white-space:pre-wrap}
.iot-warns{margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:#fde68a}
.iot-warns div{display:flex;gap:6px;align-items:flex-start}.iot-warns svg{flex-shrink:0;margin-top:2px}
.iot-conn{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);white-space:nowrap}
.iot-conn i{width:8px;height:8px;border-radius:50%;background:#475569}
.iot-conn.is-up{color:#4ade80}.iot-conn.is-up i{background:#4ade80;box-shadow:0 0 8px #4ade80}
.iot-conn.is-conn i,.iot-conn.is-half i{background:#facc15}.iot-conn.is-conn,.iot-conn.is-half{color:#fde68a}
.iot-conn.is-fail{color:#fca5a5}.iot-conn.is-fail i{background:#ef4444}
.iot-form{display:flex;flex-wrap:wrap;gap:8px}
.iot-form label{display:flex;flex-direction:column;gap:3px;width:100%;font-size:11.5px;color:#cbd5e1;font-weight:600}
.iot-form label.iot-half{width:calc(50% - 4px)}
.iot-form input,.iot-form select{background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:7px;padding:6px 8px;font-size:12.5px;outline:0;min-width:0}
.iot-form input:focus,.iot-form select:focus{border-color:#22d3ee}
.iot-wifi-d{width:100%;font-size:12px;color:#cbd5e1}
.iot-wifi-d summary{cursor:pointer;font-weight:600;margin-bottom:6px}
.iot-wifi-d label{margin-bottom:6px}.iot-wifi-d small{color:var(--muted)}
.iot-verdict{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;color:#cbd5e1;padding:8px 10px;border-radius:9px;background:#0b1426;border:1px solid #1f2b46;margin-bottom:8px}
.iot-verdict.is-ok{color:#4ade80;background:rgba(22,163,74,.12);border-color:rgba(74,222,128,.4);font-size:15px}
.iot-goals{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;font-size:12.5px;color:#94a3b8}
.iot-goals li{display:flex;gap:8px;align-items:flex-start}.iot-goals li svg{flex-shrink:0;margin-top:1px}
.iot-goals li.is-done{color:#e2e8f0}.iot-goals li.is-done svg{color:#4ade80}
.iot-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-bottom:8px}
.iot-tile{display:flex;align-items:center;gap:9px;background:#0b1426;border:1px solid #1f2b46;border-radius:10px;padding:8px 10px;color:var(--c);min-width:0}
.iot-tile span{display:flex;flex-direction:column;min-width:0}.iot-tile small{font-size:11px;color:var(--muted)}
.iot-tile b{font-size:15px;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.iot-tile.is-on{border-color:color-mix(in srgb,var(--c) 55%,transparent);box-shadow:0 0 14px -6px var(--c)}.iot-tile.is-on b{color:var(--c)}
.iot-tiles-big .iot-tile{padding:12px 14px}.iot-tiles-big .iot-tile b{font-size:18px}
.iot-cloud{display:flex;flex-direction:column;gap:12px}
.iot-cloud-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:12px}
.iot-ctl{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--line);font-size:13px;color:#e2e8f0}
.iot-ctl > span{flex:1;display:flex;flex-direction:column}.iot-ctl small{font-size:11px;color:var(--muted)}
.iot-ctl > b{min-width:38px;text-align:center;color:#94a3b8}.iot-ctl > b.is-on{color:#4ade80}
.iot-send{display:flex;gap:6px;margin-top:10px}
.iot-send input{flex:1;min-width:0;background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:7px;padding:6px 8px;font-size:12.5px}
.iot-msgs{max-height:300px;overflow:auto;display:flex;flex-direction:column;gap:3px;font-size:12px}
.iot-msgs > div{display:grid;grid-template-columns:62px 52px minmax(90px,.7fr) minmax(0,2fr);gap:8px;align-items:baseline;padding:3px 6px;border-radius:6px;background:#0b1426}
.iot-msgs time{color:var(--muted);font-variant-numeric:tabular-nums}.iot-msgs b{font-size:11px}
.iot-msgs .is-out b{color:#22d3ee}.iot-msgs .is-in b{color:#f472b6}
.iot-msgs span{color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.iot-msgs code{color:#a7f3d0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.iot-map{width:100%;height:auto;max-height:340px}
.iot-cloud .dl-charts{align-items:start}
.cw-tool.is-on{color:#fdba74}
@media(max-width:1250px){.iot-grid{grid-template-columns:200px minmax(0,1fr)}.iot-grid.no-lib{grid-template-columns:minmax(0,1fr)}.iot-grid .cw-lib{grid-row:1 / span 3}.iot-right{grid-column:2;display:grid;grid-template-columns:1fr 1fr}.iot-bottom{grid-column:2;grid-template-columns:1fr 1fr}.iot-grid.no-lib .iot-right,.iot-grid.no-lib .iot-bottom{grid-column:1}.iot-dash{grid-column:1 / span 2}}
@media(max-width:820px){.iot-grid{grid-template-columns:1fr}.iot-grid .cw-lib{grid-row:auto;height:280px}.iot-right,.iot-bottom{grid-column:1;grid-template-columns:1fr}.iot-dash{grid-column:auto}.iot-cloud-grid{grid-template-columns:1fr}}
/* Embedded Systems workbench (eb) */
.eb-stage{position:relative;flex:1;min-height:0;overflow:auto;background:radial-gradient(700px 360px at 30% 35%,rgba(30,58,138,.2),transparent 70%)}
.eb-zoom{min-width:100%;min-height:100%}
.eb-stage .em-board{width:100%;height:100%;max-height:none;min-height:0;background:none}
.eb-empty{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);background:rgba(10,18,34,.92);border:1px dashed #334155;color:#cbd5e1;border-radius:10px;padding:8px 14px;font-size:12.5px;max-width:80%;text-align:center;pointer-events:none}
.eb-devg{cursor:pointer}
.eb-devg:hover{filter:drop-shadow(0 0 4px rgba(251,146,60,.55))}
.eb-devg.is-sel{filter:drop-shadow(0 0 2px #fb923c) drop-shadow(0 0 7px #f97316)}
.eb-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#475569;margin-right:8px;vertical-align:1px}
.eb-dot.is-on{background:#4ade80;box-shadow:0 0 8px #4ade80}
.eb .cm-run.eb-stop{background:linear-gradient(180deg,#ef4444,#dc2626);border-color:#dc2626}
.eb-runrow{display:flex;gap:6px;margin:8px 0 2px}.eb-runrow .cl-btn{flex:1;justify-content:center}
.eb-inputs{margin-bottom:10px;padding-bottom:6px;border-bottom:1px solid var(--line)}
.eb-sub{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:var(--muted);margin:2px 0 6px}
.eb-in{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:#cbd5e1;margin-bottom:8px}
.eb-in-r{flex-direction:column;align-items:stretch;gap:4px}
.eb-in-r span{display:flex;justify-content:space-between;gap:6px;color:#cbd5e1;font-weight:600;font-size:12px}
.eb-in-r b{color:#fff;font-variant-numeric:tabular-nums}
.eb-in-r input{accent-color:#f97316;width:100%}
.eb-check{display:flex;align-items:center;gap:7px;font-size:12.5px;color:#cbd5e1;margin-bottom:9px}
.eb-text{width:100%;background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:8px;padding:6px 8px;font-size:13px;outline:0}
.eb-text:focus{border-color:#fb923c}
.eb-ti{color:var(--c);filter:drop-shadow(0 0 4px color-mix(in srgb,var(--c) 55%,transparent))}
.dl-tile.is-used{border-color:color-mix(in srgb,var(--c) 45%,transparent);background:color-mix(in srgb,var(--c) 9%,rgba(30,41,72,.45))}
.eb .dl-tile{cursor:pointer}
.eb-code .em-console{margin-top:8px}
.eb-serial{min-height:220px;max-height:380px}
.eb .cw-chip{display:inline-flex;align-items:center;gap:6px}
/* VLSI / HDL workbench (hd) */
.hd .cw-chip{padding:5px 12px;font-size:12px}
.hd-grid{display:grid;grid-template-columns:210px minmax(0,1fr) minmax(0,1.05fr);gap:12px;padding:0 14px 14px;min-width:0}
.hd-grid .cw-lib{grid-row:1 / span 2}
.hd-grid.no-lib{grid-template-columns:minmax(0,1fr) minmax(0,1.05fr)}
.hd-code{min-width:0;display:flex}.hd-code > .iot-panel{flex:1}
.hd-mid{grid-column:2 / span 2;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:12px;min-width:0}
.hd-bottom{grid-column:2 / span 2;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(240px,.85fr)}
.hd-grid.no-lib .hd-mid,.hd-grid.no-lib .hd-bottom{grid-column:1 / span 2}
.hd-lib{display:flex;flex-direction:column}
.hd-gate{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.hd-gate circle{fill:none}.hd-gate text{fill:currentColor;stroke:none;font:700 7px ui-sans-serif,system-ui,sans-serif}
.hd-tile{cursor:pointer!important}
.hd-tile.is-sel{border-color:#fb923c;box-shadow:0 0 0 1px #fb923c inset}
.hd-langsw{display:flex;gap:4px;margin:6px 10px 10px;background:#0a1222;border:1px solid var(--line);border-radius:9px;padding:3px}
.hd-langsw button{flex:1;border:0;background:transparent;color:#cbd5e1;border-radius:7px;padding:6px 0;font-size:12.5px;font-weight:600;cursor:pointer}
.hd-langsw button.is-on{background:linear-gradient(180deg,#fb923c,#f97316);color:#fff}
.hd-circp{min-height:420px}
.hd-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:8px;background:radial-gradient(600px 300px at 50% 45%,rgba(30,58,138,.25),transparent 70%)}
.hd-stage .cw-none{width:80%}
.hd-stage-t{position:absolute;left:12px;bottom:8px;font-size:11px;color:var(--muted)}
.hd-circ{width:100%;height:auto;max-height:330px;display:block}
.hd-circ .hd-box{fill:url(#hd-box);stroke:#3b82f6;stroke-width:1.8;filter:drop-shadow(0 0 10px rgba(59,130,246,.45))}
.hd-circ .hd-sym{fill:#e0f2fe;font:800 46px ui-sans-serif,system-ui,sans-serif}
.hd-circ .hd-sym.is-word{font-size:30px;letter-spacing:2px}
.hd-circ .hd-bname{fill:#93c5fd;font:600 12px ui-monospace,Menlo,Consolas,monospace}
.hd-circ .hd-wire{stroke:#38bdf8;stroke-width:1.8}.hd-circ .hd-wire.is-bus{stroke-width:3.2}
.hd-circ .hd-slash{stroke:#38bdf8;stroke-width:1.4}
.hd-circ .hd-clk{fill:none;stroke:#fbbf24;stroke-width:1.6}
.hd-circ .hd-port{fill:#e2e8f0;font:700 12.5px ui-monospace,Menlo,Consolas,monospace}
.hd-circ .hd-pv{fill:#4ade80;font:600 11.5px ui-monospace,Menlo,Consolas,monospace}
.hd-circ .hd-inst{fill:#0f172a;stroke:#475569}.hd-circ .hd-inst-t{fill:#cbd5e1;font:600 10px ui-monospace,Menlo,Consolas,monospace}
.hd-pick{position:absolute;top:10px;right:10px;width:310px;max-height:calc(100% - 20px);overflow:auto;background:rgba(13,21,40,.98);border:1px solid #334155;border-radius:12px;padding:10px 12px;box-shadow:0 12px 30px -10px rgba(0,0,0,.7);z-index:3}
.hd-pick .cw-desc{margin:0 0 8px}
.hd-pick-a{display:flex;gap:6px;margin:8px 0 6px}
.hd-snip{margin:0;background:#060c19;border:1px solid #1f2b46;border-radius:8px;padding:8px 10px;font:11.5px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#dbe4f3;white-space:pre;overflow:auto;max-height:220px}
.hd-snip-big{max-height:none;font-size:12.5px}
.hd-snip .hk,.em-ed .hk{color:#c084fc}.hd-snip .ht{color:#38bdf8}.hd-snip .hf{color:#fbbf24}.hd-snip .hc{color:#64748b;font-style:italic}.hd-snip .hs{color:#86efac}.hd-snip .hn{color:#fb923c}.hd-snip .hp{color:#f472b6}.hd-snip .hx{color:#2dd4bf}
.hd-runbar{border-top:1px solid rgba(148,163,184,.1)}
.hd-runbar .cl-btn{min-width:110px}
.hd-codep{min-width:0}
.hd-codep .em-ed{font-size:12.5px;--lh:19px}
.hd-ftabs{display:flex;gap:2px;margin-right:auto;min-width:0;overflow:hidden}
.hd-ftabs button{border:1px solid transparent;background:transparent;color:var(--muted);font:600 12px ui-monospace,Menlo,Consolas,monospace;padding:5px 9px;border-radius:7px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:200px}
.hd-ftabs button.is-on{background:#0b1326;border-color:var(--line2);color:#fff}
.hd-lang{background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:7px;padding:4px 6px;font-size:12px}
.hd-vhdl-note{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#fde68a;margin:0 0 6px}
.hd-msg{display:flex;align-items:flex-start;gap:7px;margin-top:8px;padding:7px 10px;border-radius:8px;font-size:12.5px;line-height:1.45;border:1px solid}
.hd-msg svg{flex-shrink:0;margin-top:2px}
.hd-msg.is-ok{color:#bbf7d0;background:rgba(22,163,74,.1);border-color:rgba(74,222,128,.3)}
.hd-msg.is-warn{color:#fde68a;background:rgba(202,138,4,.1);border-color:rgba(250,204,21,.3)}
.hd-msg.is-err{color:#fecaca;background:rgba(220,38,38,.12);border-color:rgba(248,113,113,.4)}
.hd-msg b{font-family:ui-monospace,Menlo,Consolas,monospace;color:#fff;margin-right:4px}
.hd-sel{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--muted)}
.hd-sel select{background:#0b1326;border:1px solid var(--line2);color:#e2e8f0;border-radius:7px;padding:4px 6px;font-size:12px}
.hd-wave{display:flex;overflow-y:auto;overflow-x:hidden;background:#060c19;border:1px solid #1f2b46;border-radius:9px;min-width:0}
.hd-wave-names{flex-shrink:0;border-right:1px solid #1f2b46;background:#081022}
.hd-wave-nh{display:flex;justify-content:space-between;height:22px;align-items:center;padding:0 8px;font-size:10.5px;color:var(--muted);border-bottom:1px solid #1f2b46}
.hd-wave-n{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 8px;font:12px ui-monospace,Menlo,Consolas,monospace;border-bottom:1px solid rgba(31,43,70,.5)}
.hd-wave-n span{color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hd-wave-n small{color:#64748b;margin-left:2px}
.hd-wave-n b{color:#fde68a;font-weight:700;font-variant-numeric:tabular-nums}
.hd-wave-n.is-int span{color:#c4b5fd}
.hd-wave-svg{display:block;cursor:crosshair;touch-action:none;flex-shrink:0}
.hd-wave-svg .hd-gl{stroke:#16233f;stroke-width:1}
.hd-wave-svg .hd-axis{fill:#64748b;font:10px ui-monospace,Menlo,Consolas,monospace}
.hd-wave-svg .hd-w1{fill:none;stroke:#4ade80;stroke-width:1.6}.hd-wave-svg .hd-w1.is-int{stroke:#c084fc}
.hd-wave-svg .hd-wb path{fill:rgba(56,189,248,.1);stroke:#38bdf8;stroke-width:1.2}
.hd-wave-svg .hd-wb.is-int path{fill:rgba(192,132,252,.1);stroke:#c084fc}
.hd-wave-svg .hd-wb text{fill:#e0f2fe;font:10.5px ui-monospace,Menlo,Consolas,monospace}
.hd-wave-svg .hd-cur{stroke:#fb923c;stroke-width:1.4;stroke-dasharray:4 3}
.hd-wave-svg .hd-cur-tag{fill:#f97316}.hd-wave-svg .hd-cur-t{fill:#fff;font:700 10px ui-sans-serif,system-ui,sans-serif}
.hd-pan{width:100%;margin-top:6px;accent-color:#38bdf8}
.hd-stale{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#fde68a;margin-top:6px}
.hd-synth-f{margin-bottom:8px}
.hd-kv{width:100%;border-collapse:collapse;font-size:12.5px}
.hd-kv th{text-align:left;color:var(--muted);font-weight:600;padding:5px 0;border-bottom:1px solid var(--line)}
.hd-kv td{text-align:right;color:#fff;font-weight:700;font-variant-numeric:tabular-nums;padding:5px 0;border-bottom:1px solid var(--line)}
.hd-kv td.is-ok{color:#4ade80}.hd-kv td.is-bad{color:#f87171}
.hd-kv td svg{vertical-align:-2px}
.hd-pill{font-size:11px;font-weight:700;border-radius:999px;padding:2px 8px;border:1px solid}
.hd-pill.is-ok{color:#4ade80;border-color:rgba(74,222,128,.4);background:rgba(22,163,74,.12)}
.hd-pill.is-bad{color:#f87171;border-color:rgba(248,113,113,.4);background:rgba(220,38,38,.12)}
.hd-out{overflow:auto;background:#060c19;border:1px solid #1f2b46;border-radius:9px;padding:8px 10px;font:12px/1.6 ui-monospace,Menlo,Consolas,monospace;color:#cbd5e1}
.hd-out > div{white-space:pre-wrap;word-break:break-word}
.hd-out .is-head{display:flex;align-items:center;gap:6px;color:#4ade80;font-weight:700;margin-bottom:2px}
.hd-out .is-pass{color:#86efac}.hd-out .is-fail{color:#fca5a5}.hd-out .is-info{color:#7dd3fc}.hd-out .is-sum{color:#4ade80;font-weight:700}.hd-out .is-dim{color:#64748b;margin-top:4px}
.hd-seg{display:flex;gap:2px;background:#0a1222;border:1px solid var(--line);border-radius:8px;padding:2px}
.hd-seg button{border:0;background:transparent;color:#cbd5e1;font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:6px;cursor:pointer}
.hd-seg button.is-on{background:#1e3a8a;color:#fff}
.hd-bars{display:flex;flex-direction:column;gap:7px;padding:2px 0}
.hd-bar{display:grid;grid-template-columns:62px minmax(0,1fr) 84px;align-items:center;gap:8px;font-size:12px}
.hd-bar span{font-family:ui-monospace,Menlo,Consolas,monospace;color:#e2e8f0;font-weight:700}.hd-bar span small{color:var(--muted);font-weight:500;margin-left:3px}
.hd-bar i{display:block;height:12px;background:rgba(148,163,184,.08);border-radius:4px;overflow:hidden}
.hd-bar i b{display:block;height:100%;border-radius:0 4px 4px 0}
.hd-bar em{font-style:normal;text-align:right;color:#cbd5e1;font-variant-numeric:tabular-nums}
.hd-foot{margin:8px 0 0;font-size:11.5px;color:var(--muted)}
.hd-tabpage{display:flex;flex-direction:column;gap:12px;padding:0 14px 14px;min-width:0}
.hd-row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;min-width:0}
.hd-row-tb{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
.hd-row-fp{grid-template-columns:minmax(0,1.4fr) minmax(300px,1fr)}
.hd-tbcol{display:flex;flex-direction:column;min-width:0;background:rgba(10,18,34,.7);border:1px solid rgba(148,163,184,.14);border-radius:12px}
.hd-tbcol > .iot-panel{border:0;background:transparent}
.hd-tiles{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px}
.hd-path{font-size:12.5px;line-height:1.55;color:#cbd5e1;border-radius:9px;padding:9px 11px;border:1px solid;margin-top:4px}
.hd-path.is-ok{border-color:rgba(74,222,128,.3);background:rgba(22,163,74,.07)}.hd-path.is-bad{border-color:rgba(248,113,113,.4);background:rgba(220,38,38,.08)}
.hd-notes{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:5px;font-size:12px;color:#cbd5e1}
.hd-notes li{display:flex;gap:6px;align-items:flex-start}.hd-notes li svg{flex-shrink:0;margin-top:2px}.hd-notes li.is-warn{color:#fde68a}
.hd-table{width:100%;font-size:12.5px}
.hd-table td,.hd-table th{text-align:right}.hd-table td:first-child,.hd-table th:first-child,.hd-table td:nth-child(2),.hd-table th:nth-child(2){text-align:left}
.hd-table tr.is-total td{font-weight:700;color:#fff;border-top:1px solid var(--line2)}
.hd-table tr.is-sel td{background:rgba(249,115,22,.1)}
.hd-table td.is-ok{color:#4ade80}.hd-table td.is-bad{color:#f87171}
.hd-fp{width:100%;height:auto;max-height:480px;display:block}
.hd-fp .hd-die{fill:#0b1426;stroke:#475569;stroke-width:1.5}
.hd-fp .hd-core{fill:rgba(30,58,138,.14);stroke:#334155;stroke-dasharray:5 4}
.hd-fp .hd-rowline{stroke:#1e293b;stroke-width:.8}
.hd-fp .hd-pin{fill:#fbbf24}
.hd-fp .hd-fp-t{fill:#cbd5e1;font:600 10px ui-monospace,Menlo,Consolas,monospace}
.hd-legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:#cbd5e1;margin-top:8px}
.hd-legend span{display:inline-flex;align-items:center;gap:6px}.hd-legend i{width:12px;height:10px;border-radius:2px;display:inline-block}.hd-legend i.is-pin{background:#fbbf24}
.hd-flow{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:2px}
.hd-flow li{display:flex;gap:10px;align-items:flex-start;padding:6px 4px;border-bottom:1px solid var(--line)}
.hd-flow li > span{flex-shrink:0;width:20px;display:grid;place-items:center;color:var(--muted);margin-top:1px}
.hd-flow li > span i{font-style:normal;font-size:11px;font-weight:700;width:18px;height:18px;border-radius:50%;border:1px solid var(--line2);display:grid;place-items:center}
.hd-flow li.is-done > span{color:#4ade80}
.hd-flow li div{display:flex;flex-direction:column}.hd-flow b{font-size:13px;color:#e2e8f0}.hd-flow small{font-size:11.5px;color:var(--muted)}
.hd-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:8px;background:#0f172a;border:1px solid #334155;color:#e2e8f0;border-radius:10px;padding:9px 14px;font-size:13px;box-shadow:0 14px 34px -12px rgba(0,0,0,.8)}
@media(max-width:1250px){.hd-grid{grid-template-columns:200px minmax(0,1fr)}.hd-grid.no-lib{grid-template-columns:minmax(0,1fr)}.hd-grid .cw-lib{grid-row:1 / span 4}.hd-code,.hd-mid,.hd-bottom{grid-column:2}.hd-grid.no-lib .hd-code,.hd-grid.no-lib .hd-mid,.hd-grid.no-lib .hd-bottom{grid-column:1}.hd-bottom{grid-template-columns:1fr 1fr}.hd-bottom > .hd-outp{grid-column:1 / span 2}}
@media(max-width:820px){.hd-grid{grid-template-columns:1fr}.hd-grid .cw-lib{grid-row:auto;height:300px}.hd-code,.hd-mid,.hd-bottom{grid-column:1}.hd-mid,.hd-bottom,.hd-row2{grid-template-columns:1fr}.hd-bottom > .hd-outp{grid-column:auto}}
/* ── one screen: on laptops and desktops a lab fits the window, and only its panels scroll ── */

/* the experiment brief beside the lab */
.ece-side{display:flex;flex-direction:column;background:#0d1528;color:#cbd5e1;border-bottom:1px solid var(--line);max-height:40vh}
.ece-side-h{display:flex;align-items:center;gap:8px;padding:12px 12px 12px 14px;border-bottom:1px solid var(--line);color:#fb923c}
.ece-side-h svg{flex-shrink:0}.ece-side-h b{flex:1;color:#fff;font-size:14.5px;line-height:1.3}
.ece-side-b{flex:1;min-height:0;overflow:auto;padding:12px 14px 18px;font-size:13.5px;line-height:1.6}
.ece-side-p{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.ece-side h5{margin:14px 0 4px;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#fb923c}
.ece-side p{margin:0}.ece-side ol,.ece-side ul{margin:0;padding-left:20px}.ece-side li{margin-bottom:5px}
.ece-briefbtn.is-on{background:#7c2d12;border-color:#f97316;color:#ffedd5}
@media(min-width:900px){
.ece-labwin-body:has(> .ece-side){flex-direction:row}
.ece-labwin-body > .ece-side{width:clamp(260px,18vw,330px);max-height:none;border-bottom:0;border-right:1px solid var(--line)}
.ece-labwin .ece-labwin-body > .ece-side + .cl{flex:1 1 0;min-width:0}
.ece-labwin .cl-title{overflow:hidden}.ece-labwin .cl-title > :not(h3){flex-shrink:0}
}
.ece-labwin *{scrollbar-width:thin;scrollbar-color:#334155 transparent}
@media(min-width:1100px) and (min-height:560px){
.ece-labwin-body:has(> .cw){overflow:hidden}
.ece-labwin-body > .cl:last-child:has(> .cl-body){min-height:430px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child{flex:1 1 0;min-height:0}
.ece-labwin .ece-labwin-body > .cl.cw:last-child > .cl-head{padding:8px 14px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body{flex:1;min-height:0;overflow:hidden}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body > *{min-height:0}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body > :not(.cw-top):not(.cw-tabs){flex:1;overflow:auto}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-top{padding:8px 14px 2px;align-items:center}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-tabs{padding-top:4px;padding-bottom:6px;flex-shrink:0}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;scrollbar-color:#334155 transparent;padding-bottom:2px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-results{min-height:0;overflow:auto}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body > .cw-grid{grid-template-rows:minmax(0,1.55fr) minmax(0,1fr);padding-bottom:10px;overflow:hidden}
/* Embedded: the board in the middle, parameters over code and results on the right */
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-body > .cw-grid{grid-template-columns:200px minmax(0,1fr) clamp(330px,24vw,470px);grid-template-rows:minmax(190px,.62fr) minmax(0,1fr)}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-body > .cw-grid.no-lib{grid-template-columns:minmax(0,1fr) clamp(330px,24vw,470px)}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-canvas{grid-column:-3 / -2;grid-row:1 / span 2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-params{grid-column:-2 / -1;grid-row:1}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-results{grid-column:-2 / -1;grid-row:2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-params-body > .cm-run{position:sticky;bottom:0;z-index:1}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-results .em-ed{height:max(230px,calc(100vh - 640px))!important}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-results .cl-dmg-row{grid-template-columns:1fr}
.ece-labwin .ece-labwin-body > .cl.cw:last-child.eb .cw-results .cl-dmg-fix{border-left:0}
/* VLSI and IoT: every panel gets its own cell */
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body > .hd-grid,.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body > .iot-grid{grid-template-rows:repeat(6,minmax(0,1fr));gap:10px;padding-bottom:10px;overflow:hidden}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-grid{grid-template-columns:200px minmax(0,1.2fr) minmax(0,1fr) 290px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-grid.no-lib{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) 290px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid{grid-template-columns:200px minmax(0,1.3fr) minmax(0,.8fr) 280px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid.no-lib{grid-template-columns:minmax(0,1.3fr) minmax(0,.8fr) 280px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-grid > .cw-lib,.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid > .cw-lib{grid-column:1;grid-row:1 / -1}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-mid,.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-bottom,.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid > .iot-right,.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid > .iot-bottom{display:contents}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-grid > .hd-circp{grid-column:-4 / -3;grid-row:1 / span 3;min-height:0}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-mid > :nth-child(1){grid-column:-4 / -3;grid-row:4 / span 3}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-grid > .hd-code{grid-column:-3 / -2;grid-row:1 / span 4;min-height:0;display:flex;flex-direction:column}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-bottom > :nth-child(1){grid-column:-3 / -2;grid-row:5 / span 2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-mid > :nth-child(2){grid-column:-2 / -1;grid-row:1 / span 3}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-bottom > :nth-child(2){grid-column:-2 / -1;grid-row:4}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-bottom > :nth-child(3){grid-column:-2 / -1;grid-row:5 / span 2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-bottom > :nth-child(2){grid-row:4 / span 1}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-mid > *,.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-bottom > *,.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-right > *,.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-bottom > *{min-height:0;min-width:0;overflow:auto}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-code > .hd-codep{flex:1;min-height:0;display:flex;flex-direction:column;overflow:auto}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-code .em-ed{flex:1;height:auto!important;min-height:140px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .hd-circ{max-height:100%}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid > .cw-canvas{grid-column:-4 / -3;grid-row:1 / -1;overflow:auto}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-board{height:100%;max-height:none;min-height:0}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .cw-canvas > :has(> .iot-board){flex:1 0 200px;height:200px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .cw-canvas > *{flex-shrink:0}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-bottom > :nth-child(1){grid-column:-3 / -2;grid-row:5 / span 2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-right > :nth-child(1){grid-column:-3 / -2;grid-row:1 / span 2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-right > :nth-child(2){grid-column:-3 / -2;grid-row:3 / span 2}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-bottom > :nth-child(2){grid-column:-2 / -1;grid-row:1 / span 4}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-bottom > :nth-child(3){grid-column:-2 / -1;grid-row:5 / span 2}
}
/* bigger practice area: library + workspace, results hidden */
@media(min-width:1100px) and (min-height:560px){
.ece-focus.is-on{background:#7c2d12;border-color:#f97316;color:#ffedd5}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .cw-body > .cw-grid{grid-template-rows:minmax(0,1fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child:not(.eb) .cw-grid > .cw-results{display:none}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-body > .cw-grid{grid-template-columns:200px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-body > .cw-grid.no-lib{grid-template-columns:minmax(0,1fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-canvas{grid-column:-2 / -1;grid-row:1}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-params,.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-results:not(:has(.cl-dmg)){display:none}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-results{grid-column:-2 / -1;grid-row:2;padding:0;border:0;background:none}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-grid > .cw-results > :not(:has(.cl-dmg)){display:none}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-results .cl-dmg{margin:0}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child.eb .cw-results .cl-dmg-row{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-grid{grid-template-columns:200px minmax(0,1fr) minmax(0,1.3fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-grid.no-lib{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-grid > .hd-circp{grid-column:-3 / -2}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-mid > :nth-child(1){grid-column:-3 / -2}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-grid > .hd-code{grid-column:-2 / -1;grid-row:1 / -1}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-mid > :nth-child(2),.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .hd-bottom > *{display:none}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .iot-grid{grid-template-columns:200px minmax(0,1fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .iot-grid.no-lib{grid-template-columns:minmax(0,1fr)}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .iot-grid > .cw-canvas{grid-column:-2 / -1;grid-row:1 / -1}
.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-right > *,.ece-labwin.is-focus .ece-labwin-body > .cl.cw:last-child .iot-grid .iot-bottom > *{display:none}
.ece-labwin.is-focus .cl-body{grid-template-columns:250px minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr) auto!important}
.ece-labwin.is-focus .cl-res{grid-column:1 / -1;border-top:1px solid var(--line)}
.ece-labwin.is-focus .cl-res > :not(.cl-run):not(.cl-res-body){display:none}
.ece-labwin.is-focus .cl-res-body{padding:0 12px}.ece-labwin.is-focus .cl-res-body > :not(.cl-msg){display:none}.ece-labwin.is-focus .cl-res-body .cl-msg{margin:8px 0 0}
.ece-labwin.is-focus .cl-run{justify-content:center;border-top:0}
}
@media(max-width:1499px){.ece-focus span{display:none}}
@media(min-width:900px) and (max-width:1499px){.ece-side + .cl .cl-title h3,.ece-side + .cl .cl-live{display:none}}
@media(max-width:1099px),(max-height:559px){.ece-focus{display:none}}
/* wide screens: the tabs and the experiments share one row */
@media(min-width:1500px) and (min-height:560px){
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-tabs{grid-column:1;grid-row:1;padding:8px 0 8px 14px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-top{grid-column:2;grid-row:1;padding:8px 14px}
.ece-labwin .ece-labwin-body > .cl.cw:last-child .cw-body > :not(.cw-top):not(.cw-tabs){grid-column:1 / -1;grid-row:2}
}
`
const EceStyles = () => <style>{css}</style>
export default EceStyles
