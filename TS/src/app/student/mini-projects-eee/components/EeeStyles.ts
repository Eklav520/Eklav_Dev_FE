/* Styles for the EEE virtual labs (prefix em-). The bench uses the same dark "control room" palette as
   the Mechanical process labs; the dashboard reuses the mx- classes from MechStyles. */
const BG = '#0a1222', PANEL = '#0f1b31', PANEL2 = '#13223d', LINE = 'rgba(148,163,184,.16)', TX = '#e2e8f0', MUTED = '#94a3b8', OR = '#ff7a1a'

export const EEE_CSS = `
/* hub extras */
@keyframes emPulse{0%,100%{opacity:.55}50%{opacity:1}}
.mx-exp .lab.machines{background:#dbeafe;color:#1d4ed8}

/* ── workspace ── */
.em-ws-tabs .mx-tab{display:inline-flex;align-items:center;gap:6px}
.em-ws-right{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.em-ws-right .mx-btn.ghost.on{background:#0f172a;border-color:#0f172a;color:#fff}
.em-body{display:grid;gap:10px;padding:10px;background:${BG};color:${TX};
  grid-template-columns:286px repeat(3,minmax(0,1fr)) 300px;
  grid-template-areas:"setup rig rig rig live" "setup g1 g2 g3 res"}
.em-panel{background:${PANEL};border:1px solid ${LINE};border-radius:14px;padding:12px;min-width:0;display:flex;flex-direction:column;gap:8px}
.em-ph{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px;font-weight:800;color:#fff;margin:0}
.em-ph small{font-size:11px;font-weight:700;color:${MUTED}}
.em-setup{grid-area:setup}
.em-rig{grid-area:rig;padding:10px 10px 8px}
.em-live{grid-area:live}
.em-g1{grid-area:g1}.em-g2{grid-area:g2}.em-g3{grid-area:g3}
.em-res{grid-area:res}

/* setup */
.em-f{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:#cbd5e1;margin:0;min-height:34px}
.em-f>span:first-child{flex:none;min-width:0}
.em-f select,.em-f .em-sel{flex:1;min-width:0;max-width:180px;background:${BG};color:${TX};border:1px solid rgba(148,163,184,.28);border-radius:8px;padding:7px 8px;font-size:12.5px;outline:none}
.em-f select:focus{border-color:${OR}}
.em-f select option{background:#0f172a}
.em-sel{display:block;text-align:left;opacity:.85}
.em-radios{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.em-radios label{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:${TX};margin:0;cursor:pointer;white-space:nowrap}
.em-radios input{accent-color:${OR}}
.em-np{background:${BG};border:1px solid ${LINE};border-radius:10px;padding:8px 10px;display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:11.5px}
.em-np b{grid-column:1/-1;font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:#fdba74;margin-bottom:2px}
.em-np span{color:${MUTED}}.em-np i{font-style:normal;color:${TX};text-align:right}
.em-btn-run{display:flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:11px;padding:12px;font-size:14.5px;font-weight:800;color:#fff;cursor:pointer;background:linear-gradient(180deg,#ff8a3d,#f06400);box-shadow:0 10px 24px -10px rgba(255,107,0,.8)}
.em-btn-run.stop{background:linear-gradient(180deg,#ef4444,#b91c1c);box-shadow:0 10px 24px -10px rgba(239,68,68,.8)}
.em-btn-run:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}
.em-btn2{display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid rgba(148,163,184,.3);background:${PANEL2};color:${TX};border-radius:10px;padding:9px 10px;font-size:12.5px;font-weight:700;cursor:pointer}
.em-btn2:hover:not(:disabled){border-color:${OR};color:#fff}
.em-btn2:disabled{opacity:.45;cursor:not-allowed}
.em-btn2.rec{border-color:rgba(74,222,128,.55);color:#bbf7d0}
.em-btn2.rec:hover:not(:disabled){background:rgba(22,101,52,.35);border-color:#4ade80}
.em-row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.em-msg{border-radius:10px;padding:8px 10px;font-size:12px;line-height:1.45;display:flex;gap:7px;align-items:flex-start}
.em-msg.err{background:rgba(127,29,29,.5);border:1px solid rgba(248,113,113,.45);color:#fecaca}
.em-msg.warn{background:rgba(120,53,15,.45);border:1px solid rgba(251,191,36,.35);color:#fde68a}
.em-msg.info{background:rgba(12,74,110,.45);border:1px solid rgba(56,189,248,.35);color:#bae6fd}
.em-msg svg{flex:none;margin-top:1px}
.em-msg button{margin-left:auto;flex:none;border:0;border-radius:7px;background:${OR};color:#fff;font-weight:800;font-size:11px;padding:4px 9px;cursor:pointer}
.em-spacer{flex:1}

/* rig */
.em-rig-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.em-status{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;border-radius:999px;padding:4px 10px;background:${BG};border:1px solid ${LINE};color:${MUTED}}
.em-status i{width:8px;height:8px;border-radius:50%;background:#64748b}
.em-status.on{color:#bbf7d0;border-color:rgba(74,222,128,.4)}.em-status.on i{background:#22c55e;box-shadow:0 0 8px #22c55e}
.em-status.trip{color:#fecaca;border-color:rgba(248,113,113,.45)}.em-status.trip i{background:#ef4444;box-shadow:0 0 8px #ef4444}
.em-rig-svg{width:100%;height:auto;display:block;border-radius:11px;background:radial-gradient(800px 320px at 50% 30%,#1b2f55 0%,#0d1830 60%,#09111f 100%);border:1px solid ${LINE}}
.em-spin{transform-box:fill-box;transform-origin:center;animation:emSpin linear infinite}
@keyframes emSpin{to{transform:rotate(360deg)}}
.em-flow{stroke-dasharray:6 8;animation:emFlow .9s linear infinite}
@keyframes emFlow{to{stroke-dashoffset:-14}}
.em-glow{filter:drop-shadow(0 0 6px rgba(253,224,71,.9))}

/* live measurements */
.em-meas{display:flex;flex-direction:column}
.em-meas>div{display:flex;align-items:center;gap:9px;padding:7px 2px;border-bottom:1px solid ${LINE};font-size:12.5px;color:#cbd5e1}
.em-meas>div:last-child{border-bottom:0}
.em-meas svg{flex:none;color:${OR}}
.em-meas span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.em-meas b{font-variant-numeric:tabular-nums;color:#fff;font-weight:800;white-space:nowrap}
.em-meas b em{font-style:normal;color:${MUTED};font-weight:700;font-size:11px;margin-left:2px}
.em-meas b.neg{color:#fca5a5}
.em-meas .sep{padding:4px 2px 2px;border-bottom:0;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#64748b}

/* charts */
.em-chart{width:100%;height:auto;display:block}
.em-chart-note{font-size:10.5px;color:${MUTED};margin-top:-2px}
.em-legend{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:10.5px;color:${MUTED}}
.em-legend span{display:inline-flex;align-items:center;gap:4px}
.em-legend i{display:inline-block;width:12px;height:3px;border-radius:2px}
.em-legend i.d{background-image:repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 5px)!important}

/* results */
.em-chk{display:flex;flex-direction:column;gap:6px}
.em-chk>div{display:flex;gap:8px;align-items:flex-start;font-size:12px;color:${MUTED};line-height:1.4}
.em-chk>div.ok{color:${TX}}
.em-chk svg{flex:none;margin-top:1px}
.em-insight{display:flex;flex-direction:column;gap:5px;border-top:1px dashed ${LINE};padding-top:8px}
.em-insight div{font-size:11.5px;color:#cbd5e1;line-height:1.45;padding-left:12px;position:relative}
.em-insight div::before{content:'';position:absolute;left:2px;top:7px;width:5px;height:5px;border-radius:50%;background:${OR}}
.em-prog{height:6px;border-radius:99px;background:${BG};overflow:hidden}
.em-prog i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#4ade80);border-radius:99px}

/* tabs with dark pages */
.em-page{background:${BG};color:${TX};padding:14px;display:flex;flex-direction:column;gap:12px;min-height:600px}
.em-card{background:${PANEL};border:1px solid ${LINE};border-radius:14px;padding:14px}
.em-card h3{font-size:14.5px;font-weight:800;color:#fff;margin:0 0 4px;display:flex;align-items:center;gap:8px}
.em-card p.sub{font-size:12px;color:${MUTED};margin:0 0 10px}
.em-tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.em-tbl th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:${MUTED};font-weight:800;padding:8px 10px;border-bottom:1px solid ${LINE};background:rgba(148,163,184,.06);white-space:nowrap}
.em-tbl td{padding:7px 10px;border-bottom:1px solid ${LINE};color:${TX};font-variant-numeric:tabular-nums;white-space:nowrap}
.em-tbl td.d{color:#fdba74}
.em-tbl tr.pick td{background:rgba(255,122,26,.08)}
.em-tbl tbody tr:hover td{background:rgba(148,163,184,.05)}
.em-tbl .x{border:0;background:transparent;color:#64748b;cursor:pointer;padding:2px;display:inline-flex}
.em-tbl .x:hover{color:#f87171}
.em-tbl input[type=radio]{accent-color:${OR}}
.em-scroll{overflow-x:auto}
.em-empty{padding:26px;text-align:center;color:#64748b;font-size:12.5px;border:1px dashed ${LINE};border-radius:11px}

/* calculations */
.em-calc{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px}
.em-ans{background:${PANEL2};border:1px solid ${LINE};border-radius:12px;padding:11px;display:flex;flex-direction:column;gap:7px}
.em-ans.ok{border-color:rgba(74,222,128,.55)}.em-ans.bad{border-color:rgba(248,113,113,.55)}
.em-ans-h{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:800;color:#fff}
.em-ans-in{display:flex;align-items:center;gap:6px}
.em-ans-in input{flex:1;min-width:0;background:${BG};border:1px solid rgba(148,163,184,.3);color:#fff;border-radius:8px;padding:7px 9px;font-size:13px;font-weight:700;outline:none;font-variant-numeric:tabular-nums}
.em-ans-in input:focus{border-color:${OR}}
.em-ans-in em{font-style:normal;color:${MUTED};font-size:12px;min-width:26px}
.em-ans-st{font-size:11.5px;font-weight:700;display:flex;align-items:center;gap:5px}
.em-ans-st.ok{color:#4ade80}.em-ans-st.bad{color:#f87171}.em-ans-st.rev{color:#fbbf24}
.em-steps{background:${BG};border-radius:9px;padding:8px 10px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:#cbd5e1;font-family:ui-monospace,Consolas,monospace;line-height:1.5}
.em-link{border:0;background:transparent;color:#fdba74;font-size:11.5px;font-weight:700;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px}
.em-link:hover{color:#fff}
.em-formulas{display:flex;flex-wrap:wrap;gap:6px}
.em-formulas span{background:${BG};border:1px solid ${LINE};border-radius:8px;padding:5px 9px;font-size:12px;color:#e2e8f0;font-family:ui-monospace,Consolas,monospace}

/* viva */
.em-viva{display:flex;flex-direction:column;gap:8px}
.em-q{background:${PANEL2};border:1px solid ${LINE};border-radius:12px;overflow:hidden}
.em-q button{width:100%;display:flex;align-items:center;gap:10px;border:0;background:transparent;color:#fff;font-size:13px;font-weight:700;text-align:left;padding:11px 13px;cursor:pointer}
.em-q button b{flex:none;width:24px;height:24px;border-radius:7px;background:rgba(255,122,26,.15);color:#fdba74;display:inline-flex;align-items:center;justify-content:center;font-size:11.5px}
.em-q button span{flex:1}
.em-q button svg{flex:none;color:${MUTED};transition:transform .15s}
.em-q.open button svg{transform:rotate(180deg)}
.em-q p{margin:0;padding:0 13px 12px 47px;font-size:12.5px;line-height:1.6;color:#cbd5e1}

/* connections */
.em-board-wrap{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:12px}
.em-board{width:100%;height:auto;display:block;background:#0c1729;border:1px solid ${LINE};border-radius:12px;user-select:none}
.em-board .term{cursor:pointer}
.em-board .term:hover circle.ring{stroke:#fff}
.em-board .wire{cursor:pointer}
.em-board .wire:hover{stroke-width:5}
.em-side-list{display:flex;flex-direction:column;gap:6px;font-size:12px;color:#cbd5e1;line-height:1.45}
.em-side-list li{margin-left:16px}
.em-swatch{display:flex;gap:6px}
.em-swatch button{width:22px;height:22px;border-radius:50%;border:2px solid transparent;cursor:pointer}
.em-swatch button.on{border-color:#fff}

/* schematic */
.em-sch{width:100%;height:auto;display:block;background:#fff;border-radius:12px}

/* report (white) */
.em-rep h3{font-size:14px;color:#c2410c;margin:18px 0 6px}
.em-rep table{border-collapse:collapse;width:100%;font-size:12px;margin:4px 0}
.em-rep td,.em-rep th{border:1px solid #cbd5e1;padding:4px 7px;text-align:left}
.em-rep th{background:#f1f5f9}
.em-rep .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.em-rep svg{max-width:100%;height:auto}

/* ═════════ hub (dark, mock-up layout) ═════════ */
.mx-page.em-hub{background:${BG};color:${TX};padding:16px 18px 40px}
.em-hero{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 380px auto;align-items:stretch;gap:14px;border-radius:18px;overflow:hidden;margin-bottom:14px;min-height:150px;
  background:radial-gradient(520px 220px at 70% 120%,rgba(249,115,22,.28),transparent 70%),linear-gradient(110deg,#0b1428 0%,#101d38 55%,#1a1a2e 100%);border:1px solid ${LINE}}
.em-hero-l{padding:16px 0 18px 22px;display:flex;flex-direction:column;gap:12px;min-width:0;position:relative;z-index:1}
.em-crumb{display:flex;align-items:center;gap:7px;font-size:13px;color:#cbd5e1;flex-wrap:wrap}
.em-crumb svg{color:${MUTED}}.em-crumb .on{color:#fff;font-weight:600}
.em-hero-title{display:flex;align-items:center;gap:14px}
.em-hero-bolt{color:#f59e0b;fill:rgba(245,158,11,.25);flex:none;filter:drop-shadow(0 0 10px rgba(245,158,11,.55))}
.em-hero-title h1{margin:0;font-size:34px;line-height:1.1;font-weight:800;color:#fff;letter-spacing:-.01em}
.em-hero-title h1 em{font-style:normal;color:${OR}}
.em-hero-title p{margin:6px 0 0;font-size:14px;color:#cbd5e1;max-width:560px}
.em-hero-art{width:100%;height:100%;min-height:150px;display:block;align-self:end;-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 85%,transparent);mask-image:linear-gradient(90deg,transparent,#000 22%,#000 85%,transparent)}
.em-hero-r{display:flex;flex-direction:column;justify-content:center;gap:10px;padding:16px 18px 16px 0;position:relative;z-index:1}
.em-hero-chk{list-style:none;margin:0;padding:12px 18px;border:1.5px solid ${OR};border-radius:12px;background:rgba(10,18,34,.75);display:flex;flex-direction:column;gap:7px;box-shadow:0 0 24px -8px rgba(255,122,26,.6)}
.em-hero-chk li{display:flex;align-items:center;gap:10px;font-size:14px;color:#fff;white-space:nowrap}
.em-hero-chk svg{color:${OR};flex:none}
.em-work-b{display:flex;align-items:center;gap:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,27,49,.85);color:${TX};border-radius:10px;padding:8px 12px;font-size:12.5px;font-weight:700;cursor:pointer}
.em-work-b b{background:${OR};color:#fff;border-radius:99px;font-size:10.5px;padding:1px 7px}
.em-work-b .em-work-p{margin-left:auto;color:${MUTED};font-weight:600;font-size:11.5px}
.em-work-b:hover,.em-work-b.on{border-color:${OR};color:#fff}

.em-mods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:16px}
.em-mod{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px;padding:12px 14px 14px;border-radius:14px;cursor:pointer;color:${TX};
  background:linear-gradient(180deg,#13223d,#0e1a30);border:1px solid rgba(148,163,184,.22);transition:transform .15s,border-color .15s,box-shadow .15s}
.em-mod:hover{transform:translateY(-2px);border-color:rgba(255,122,26,.6)}
.em-mod.on{border:2px solid ${OR};background:linear-gradient(180deg,#3a2210,#1c1a24 70%);box-shadow:0 0 0 1px rgba(255,122,26,.35),0 0 26px -4px rgba(255,122,26,.75)}
.em-mod-art{position:relative;display:block;width:100%;height:150px;border-radius:12px;overflow:hidden;background:#0f172a}
.em-mod-art svg{width:100%;height:100%;display:block;overflow:visible}
.em-mod b{font-size:18px;font-weight:800;color:#fff;line-height:1.2}
.em-mod small{font-size:13.5px;color:${MUTED};line-height:1.4}
.em-mod.on small{color:#e2e8f0}

.em-sec-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:4px 2px 10px}
.em-sec-h h2{margin:0;font-size:18px;font-weight:800;color:#fff}
.em-sec-h span{font-size:12.5px;color:${MUTED}}
.em-mod-cta{margin-top:auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:10px;border-top:1px solid ${LINE};font-size:12.5px;color:${MUTED}}
.em-mod-cta i{font-style:normal;display:inline-flex;align-items:center;gap:5px;color:#fff;font-weight:800;font-size:13.5px;background:linear-gradient(180deg,#ff8a3d,#f06400);border-radius:9px;padding:7px 14px}
.em-mod:hover .em-mod-cta i{color:#fff}
.em-mod b{margin-top:4px}
.em-crumb-b{border:0;background:transparent;color:#cbd5e1;padding:0;font:inherit;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(203,213,225,.35);text-underline-offset:3px}
.em-crumb-b:hover{color:#fff}
.em-labbar-l>svg{color:#f59e0b}
.em-btn-run.sm{display:inline-flex;padding:10px 18px;font-size:13.5px}

/* lab frame */
.em-lab{container-type:inline-size;background:#0c1629;border:1px solid ${LINE};border-radius:18px;padding:12px;margin-bottom:14px}
.em-lab.full{position:fixed;inset:0;z-index:1500;border-radius:0;margin:0;overflow:auto;padding:12px 16px}
.em-labbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 6px 12px;border-bottom:1px solid ${LINE};margin-bottom:12px}
.em-labbar-l{display:flex;align-items:center;gap:9px;min-width:0;flex-wrap:wrap}
.em-labbar-ico{color:#f59e0b;fill:rgba(245,158,11,.3)}
.em-labbar-l>b{font-size:17px;color:#fff;font-weight:800}
.em-labbar-sep{color:${MUTED}}
.em-labbar-exp{font-size:12.5px;color:#94a3b8;padding-left:10px;border-left:1px solid rgba(148,163,184,.3)}.em-labbar-exp i{font-style:normal;color:#fff}
.em-docname{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#cbd5e1;background:${PANEL2};border:1px solid ${LINE};border-radius:8px;padding:3px 8px}
.em-docname em{font-style:normal;color:#4ade80;font-weight:800;margin-left:4px}
.em-dirty{font-size:11.5px;font-weight:800;color:#fbbf24}
.em-labbar-r{display:flex;gap:8px;align-items:center}
.em-hb{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(148,163,184,.35);background:${PANEL};color:${TX};border-radius:9px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
.em-hb:hover:not(:disabled),.em-hb.on{border-color:${OR};color:#fff;background:rgba(255,122,26,.12)}
.em-hb.or{background:linear-gradient(180deg,#ff8a3d,#f06400);border-color:transparent;color:#fff}
.em-hb.or:hover:not(:disabled){filter:brightness(1.08)}
.em-hb.ic{padding:7px 9px}
.em-hb.sm{padding:4px 10px;font-size:12px}
.em-hb:disabled{opacity:.5;cursor:not-allowed}

/* machine families + experiment header + tabs */
.em-ws{display:flex;flex-direction:column;gap:12px}
.em-exp-h{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:2px 2px}
.em-exp-h h2{margin:0;display:flex;align-items:center;gap:10px;font-size:20px;font-weight:800;color:#fff;min-width:0}
.em-exp-h h2 svg{color:#f59e0b;fill:rgba(245,158,11,.25);flex:none}
.em-exp-h h2 span{color:#fff}
.em-exp-acts{display:flex;gap:8px;flex-wrap:wrap}
.em-tabs{display:flex;gap:8px;flex-wrap:wrap}
.em-tab{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 18px;border-radius:10px;border:1px solid rgba(148,163,184,.3);background:${PANEL};color:${TX};font-size:13.5px;font-weight:600;cursor:pointer}
.em-tab:hover{border-color:${OR};color:#fff}
.em-tab.on{background:linear-gradient(180deg,#ff8a3d,#f06400);border-color:transparent;color:#fff;font-weight:800;box-shadow:0 8px 20px -10px rgba(255,107,0,.9)}
.em-tab small{background:rgba(255,255,255,.18);border-radius:99px;font-size:10.5px;padding:1px 7px;font-weight:800}
.em-tab svg.ok{color:#4ade80}.em-tab.on svg.ok{color:#fff}
.em-ws>.em-body,.em-ws>.em-page{border-radius:14px}
.em-ws>.em-body{padding:0;background:transparent}
.em-ws>.em-page{padding:0;background:transparent}
.em-ws>.mx-rep-wrap{background:transparent}

/* setup panel v2 */
.em-ph{font-size:16px}
.em-np-b{border:1px solid rgba(148,163,184,.3);background:transparent;color:${MUTED};border-radius:7px;font-size:11px;font-weight:700;padding:3px 8px;display:inline-flex;align-items:center;gap:4px;cursor:pointer}
.em-np-b:hover{color:#fff;border-color:${OR}}
.em-f{font-size:13.5px;color:#e2e8f0}
.em-f.top{align-items:flex-start}.em-f.top>span:first-child{padding-top:3px}
.em-f select,.em-box{max-width:170px;font-size:13px;padding:7px 10px;border-radius:8px}
.em-box{flex:1;min-width:0;background:${BG};color:${TX};border:1px solid rgba(148,163,184,.28);text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.em-radios{flex-direction:column;align-items:flex-start;gap:6px}
.em-radios label{font-size:13px}
.em-radios label.on{color:#fff;font-weight:700}
.em-sub{font-size:15px;font-weight:800;color:#fff;margin-top:4px;padding-top:10px;border-top:1px solid ${LINE}}
.em-slider{display:flex;flex-direction:column;gap:5px;font-size:13px;color:#e2e8f0}
.em-slider-row{display:flex;align-items:center;gap:10px}
.em-slider-row input[type=range]{flex:1;min-width:0;-webkit-appearance:none;appearance:none;height:6px;border-radius:99px;margin:0;cursor:pointer;
  background:linear-gradient(90deg,${OR} 0,${OR} var(--p,0%),#334155 var(--p,0%),#334155 100%)}
.em-slider-row input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid ${OR};box-shadow:0 0 0 4px rgba(255,122,26,.2)}
.em-slider-row input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid ${OR}}
.em-val{flex:none;display:inline-flex;align-items:center;gap:4px;width:92px;justify-content:flex-end;background:${BG};border:1px solid rgba(148,163,184,.35);border-radius:8px;padding:5px 8px;font-variant-numeric:tabular-nums}
.em-val input{width:100%;min-width:0;background:transparent;border:0;color:#fff;font-weight:800;text-align:right;outline:none;font-size:13px;padding:0}
.em-val em{font-style:normal;color:${MUTED};font-weight:700;font-size:11.5px}
.em-slider small{font-size:10.5px;color:#64748b;display:flex;justify-content:space-between}
.em-slider.off{opacity:.4}
.em-btn-run{font-size:17px;padding:14px;border-radius:12px}
.em-row2.rec{grid-template-columns:1fr auto}
.em-btn2{font-size:13px;padding:10px;white-space:nowrap}
.em-setup .em-ph{white-space:nowrap}

/* live + results v2 */
.em-meas>div{font-size:13.5px;padding:8px 2px;color:#e2e8f0}
.em-meas b{font-size:14px}
.em-meas .ico{flex:none;width:22px;height:22px;border-radius:50%;border:1.5px solid ${OR};color:${OR};display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;font-style:normal}
.em-meas .ico svg{color:${OR}}
.em-chk>div{font-size:13px}
.em-rig{display:flex;flex-direction:column}
.em-rig .em-rig-svg{flex:none;height:auto;min-height:300px}
.em-chart{max-height:230px}
.em-meas b em{margin-left:4px}
.em-body{grid-template-columns:270px repeat(3,minmax(0,1fr)) 290px}
.em-g1 .em-ph,.em-g2 .em-ph,.em-g3 .em-ph{font-size:14.5px!important}

.em-foot{display:grid;grid-template-columns:minmax(280px,380px) minmax(0,1fr);gap:14px}
.em-card h3 svg{color:${OR}}
.em-prog-in{display:flex;align-items:center;gap:16px}
.em-ring{width:84px;height:84px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;position:relative}
.em-ring::before{content:'';position:absolute;inset:9px;border-radius:50%;background:${PANEL}}
.em-ring span{position:relative;font-size:17px;font-weight:800;color:#fff}
.em-prog-in>div>b{font-size:14px;color:#fff}
.em-next{display:flex;flex-direction:column;gap:4px;margin-top:6px}
.em-next button{border:0;background:transparent;color:#fdba74;font-size:12.5px;text-align:left;padding:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.em-next button:hover{color:#fff}
.em-next span{font-size:12.5px;color:#cbd5e1}
.em-work td small{display:block;color:${MUTED};font-size:11px;white-space:normal}
.em-work .mx-st{font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px}
.em-work .mx-st.submitted{background:rgba(34,197,94,.15);color:#4ade80}
.em-work .mx-st.draft{background:rgba(148,163,184,.15);color:#cbd5e1}
.em-work td.r{text-align:right;display:flex;gap:6px;justify-content:flex-end;align-items:center}

/* ═════════ Electrical Circuits Lab ═════════ */
.ec-body{display:grid;gap:10px;grid-template-columns:280px repeat(2,minmax(0,1fr)) 320px;grid-template-areas:"setup sch sch live" "setup g1 g2 res"}
.ec-sch-p{grid-area:sch}
.ec-g1{grid-area:g1}.ec-g2{grid-area:g2}
.ec-sch{width:100%;height:auto;display:block;border-radius:11px;background:radial-gradient(700px 300px at 50% 40%,#13254a 0%,#0c1830 70%,#09111f 100%);border:1px solid ${LINE}}
.ec-radios{display:flex;flex-direction:column;gap:7px}
.ec-radios label{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#cbd5e1;margin:0;cursor:pointer}
.ec-radios label.on{color:#fff;font-weight:700}
.ec-radios input{accent-color:${OR};width:16px;height:16px}
.ec-verdict{display:flex;gap:10px;align-items:flex-start;border:1.5px solid #22c55e;background:rgba(21,128,61,.28);color:#dcfce7;border-radius:12px;padding:10px 12px;font-size:13px;font-weight:700;line-height:1.45;box-shadow:0 0 18px -6px rgba(34,197,94,.7)}
.ec-verdict svg{flex:none;color:#4ade80}
.ec-verdict.bad{border-color:rgba(251,191,36,.6);background:rgba(120,53,15,.35);color:#fde68a;box-shadow:none}
.ec-verdict.bad svg{color:#fbbf24}

.pe-sum>div{display:grid;grid-template-columns:18px auto 1fr;gap:7px;align-items:center}
.pe-sum>div b{text-align:right;color:#fff;font-weight:800;font-variant-numeric:tabular-nums}
.pe-scope{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:12px}
.pe-kv{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 18px}
.pe-kv.one{grid-template-columns:1fr}
.pe-kv>div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px dashed rgba(148,163,184,.2);padding:6px 0;font-size:13px;color:#cbd5e1}
.pe-kv>div b{color:#fde68a;font-variant-numeric:tabular-nums;text-align:right}

/* the meters and the step guide make a tall side column: the drawing, the graphs and the results stack beside it, so no gap is left under the drawing */
.ec-body{grid-template-areas:"setup sch sch live" "setup g1 g2 live" "setup res res live";grid-template-rows:auto auto 1fr}
.em-body{grid-template-areas:"setup rig rig rig live" "setup g1 g2 g3 live" "setup res res res live";grid-template-rows:auto auto 1fr}
.em-res .em-chk{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));column-gap:26px}

/* responsive — by the lab's own width, so the app sidebar is accounted for */
@container (max-width:1240px){.ec-body,.em-body{grid-template-rows:none}}
@container (max-width:1240px){
  .em-body{grid-template-columns:260px repeat(3,minmax(0,1fr));grid-template-areas:"setup rig rig rig" "setup live live res" "setup g1 g2 g3"}
  .em-setup{align-self:start}.em-setup .em-spacer{display:none}
  .em-live .em-meas{display:grid;grid-template-columns:1fr 1fr;column-gap:20px}
  .em-meas .sep{grid-column:1/-1}
}
@container (max-width:1240px){
  .ec-body{grid-template-columns:260px repeat(2,minmax(0,1fr));grid-template-areas:"setup sch sch" "setup live res" "setup g1 g2"}
}
@container (max-width:980px){
  .pe-kv{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ec-body{grid-template-columns:260px minmax(0,1fr);grid-template-areas:"setup sch" "setup live" "g1 g1" "g2 g2" "res res"}
  .em-body{grid-template-columns:270px minmax(0,1fr);grid-template-areas:"setup rig" "setup live" "g1 g1" "g2 g2" "g3 g3" "res res"}
  .em-board-wrap{grid-template-columns:1fr}
}
@container (max-width:700px){
  .pe-kv{grid-template-columns:1fr}
  .ec-body{grid-template-columns:1fr;grid-template-areas:"setup" "sch" "live" "g1" "g2" "res"}
  .em-body{grid-template-columns:1fr;grid-template-areas:"setup" "rig" "live" "g1" "g2" "g3" "res"}
  .em-live .em-meas{grid-template-columns:minmax(0,1fr)}
  .em-rep .grid2{grid-template-columns:1fr}
  .em-exp-h h2{font-size:16px}
}
@media (max-width:1000px){.em-mods{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:1400px){
  .em-hero{grid-template-columns:minmax(0,1fr) auto}.em-hero-art{display:none}
}
@media (max-width:760px){
  .em-mods{grid-template-columns:1fr}
  .em-hero{grid-template-columns:1fr}.em-hero-r{padding:0 18px 16px}
  .em-hero-title h1{font-size:26px}
  .em-foot{grid-template-columns:1fr}
}

/* ── full screen: the whole bench fits the screen; panels shrink or scroll inside instead of the page ── */
@media (min-width:1100px) and (min-height:620px){
  .em-lab.full{display:flex;flex-direction:column;overflow:hidden;padding:8px 14px 12px}
  .em-lab.full .em-labbar{flex:none;padding:2px 2px 8px;margin-bottom:8px}
  .em-lab.full .em-ws{flex:1;min-height:0;display:grid;gap:8px 12px;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr)}
  .em-lab.full .em-exp-h{grid-area:2/1/3/3}
  .em-lab.full .em-tabs{grid-area:3/1/4/2}
  .em-lab.full .em-ws>.ec-body,.em-lab.full .em-ws>.em-body,.em-lab.full .em-ws>.em-page,.em-lab.full .em-ws>.mx-rep-wrap{grid-area:4/1/5/3;min-width:0;min-height:0}
  .em-lab.full .em-ws>.em-page,.em-lab.full .em-ws>.mx-rep-wrap{overflow:auto}
  .em-lab.full .em-exp-h h2{font-size:18px}
  .em-lab.full .em-tab{height:34px;padding:0 15px}
  .em-lab.full .ec-body{grid-template-columns:280px repeat(2,minmax(0,1fr)) 300px;grid-template-areas:"setup sch sch live" "setup g1 g2 live" "setup g1 g2 res";grid-template-rows:minmax(0,2.1fr) minmax(0,.5fr) minmax(0,.5fr)}
  .em-lab.full .em-body{grid-template-columns:280px repeat(3,minmax(0,1fr)) 300px;grid-template-areas:"setup rig rig rig live" "setup g1 g2 g3 live" "setup g1 g2 g3 res";grid-template-rows:minmax(0,2.1fr) minmax(0,.5fr) minmax(0,.5fr)}
  .em-lab.full .ec-body>*,.em-lab.full .em-body>*{min-height:0;overflow:hidden}
  .em-lab.full .em-setup,.em-lab.full .em-live,.em-lab.full .em-res{overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.35) transparent;align-self:stretch}
  .em-lab.full .em-panel>*{flex-shrink:0}
  .em-lab.full .em-live .em-meas{display:flex}
  .em-lab.full .em-res .em-chk{display:block}
  .em-lab.full .em-meas>div{padding:4px 2px}
  .em-lab.full .hw{margin-top:8px;padding-top:10px}.em-lab.full .hw-say{min-height:96px}
  .em-lab.full .ec-sch-p>.ec-sch,.em-lab.full .em-rig>.em-rig-svg,.em-lab.full .em-panel>.em-chart{flex:1 1 0;min-height:0;height:0}
  .em-lab.full .pe-play{margin-top:0;padding:7px 12px;flex-flow:row wrap;gap:4px 16px;align-items:center}
  .em-lab.full .pe-play-row{flex:1 0 100%}
  .em-lab.full .pe-now,.em-lab.full .pe-event{font-size:12px}
}

/* ── PE execution playback ── */
.em-mode{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 14px;padding:10px 16px;border-radius:12px;border:1px solid rgba(56,189,248,.3);background:linear-gradient(90deg,rgba(14,116,144,.25),rgba(15,27,49,.7));color:#cbd5e1;font-size:13.5px}
.em-mode>svg{flex:none;color:#38bdf8}.em-mode>span{flex:1 1 320px;min-width:0}.em-mode b{color:#fff}
.em-mode a{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:13px;color:#7dd3fc;text-decoration:none;padding:7px 12px;border-radius:9px;border:1px solid rgba(125,211,252,.4)}.em-mode a:hover{color:#fff;border-color:#7dd3fc}
.em-mode.is-exp{border-color:rgba(255,122,26,.4);background:linear-gradient(90deg,rgba(194,65,12,.25),rgba(15,27,49,.7))}.em-mode.is-exp>svg{color:#ff9a4d}.em-mode.is-exp a{color:#fdba74;border-color:rgba(253,186,116,.4)}.em-mode.is-exp a:hover{color:#fff;border-color:#fdba74}
.em-iptabs{display:flex;gap:8px;margin-bottom:14px;padding:6px;border-radius:13px;background:${PANEL};border:1px solid ${LINE}}
.em-iptabs button{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;padding:11px 12px;border:0;border-radius:9px;background:none;color:#cbd5e1;font-size:14.5px;font-weight:700;cursor:pointer}
.em-iptabs button:hover{background:rgba(148,163,184,.1);color:#fff}.em-iptabs button.on{background:linear-gradient(180deg,#ff8a3d,#f06400);color:#fff}.em-iptabs small{font-size:12px;padding:1px 8px;border-radius:99px;background:rgba(2,6,23,.35);color:#fff}
.em-ipbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;color:#fff}.em-ipbar>b{font-size:18px;font-weight:800}.em-ipbar>small{margin-right:auto;font-size:12.5px;padding:2px 9px;border-radius:99px;background:rgba(148,163,184,.18)}
.em-ipbar label{display:flex;align-items:center;gap:8px;margin:0;padding:0 12px;height:40px;width:270px;border-radius:10px;border:1px solid ${LINE};background:#0a1426;color:${MUTED}}.em-ipbar label:focus-within{border-color:${OR}}.em-ipbar input{flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font-size:13.5px}
.em-ipbar select{height:40px;padding:0 12px;border-radius:10px;border:1px solid ${LINE};background:#0a1426;color:#fff;font-size:13.5px;font-weight:600}
.em-iplist{display:flex;flex-direction:column;gap:12px}
.em-ip{display:grid;grid-template-columns:132px minmax(0,1fr) 120px 130px 172px;align-items:center;gap:18px;padding:14px 16px;border-radius:14px;border:1px solid ${LINE};background:${PANEL};color:${TX}}.em-ip:hover{border-color:rgba(255,122,26,.5)}
.em-ip-art .ex-ico{display:block;width:132px;height:96px;padding:8px;border-radius:12px}
.em-ip h4{margin:0 0 7px;font-size:16px;font-weight:800;color:#fff;line-height:1.3}.em-ip p{margin:8px 0;font-size:13.5px;line-height:1.5;color:#b6c2d6}
.em-ip-main>small{display:flex;align-items:center;gap:6px;font-size:12.5px;color:${MUTED}}.em-ip-main>small b{color:#fff}
.em-ip-tags{display:flex;gap:7px;flex-wrap:wrap}.em-ip-tags span{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;padding:3px 10px;border-radius:99px;color:#fdba74;background:rgba(255,122,26,.13)}
.em-ip-tags .lv{color:#4ade80;background:rgba(34,197,94,.14)}.em-ip-tags .lv.intermediate{color:#fbbf24;background:rgba(245,158,11,.14)}.em-ip-tags .lv.advanced{color:#fca5a5;background:rgba(239,68,68,.15)}
.em-ip-col{display:flex;align-items:center;gap:10px}.em-ip-col>svg{color:${MUTED};flex:none}.em-ip-col small{display:block;font-size:12px;color:${MUTED}}.em-ip-col b{font-size:13.5px;color:#fff;white-space:nowrap}.em-ip-col b.st-done{color:#4ade80}.em-ip-col b.st-wip{color:#fbbf24}
.em-ip>.em-hb{justify-content:center;white-space:nowrap}
@media(max-width:1180px){.em-ip{grid-template-columns:100px auto auto minmax(0,1fr);gap:12px 22px}.em-ip-art{grid-row:1/3}.em-ip-art .ex-ico{width:100px;height:74px}.em-ip-main{grid-column:2/5}.em-ip>.em-hb{justify-self:end}}
.em-hub .mx-flash.ok{background:rgba(22,101,52,.35);border-color:rgba(74,222,128,.45);color:#86efac}
@media(max-width:700px){.em-iptabs button{min-width:0;padding:10px 6px;font-size:13px;gap:6px}.em-iptabs button>svg{display:none}.em-ip{display:flex;flex-wrap:wrap;gap:12px}.em-ip-main{flex:1 1 100%}.em-ip-art{display:none}.em-ip>.em-hb{flex:1 1 100%}.em-ipbar label,.em-ipbar select{width:100%}}
.em-own{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:16px 0;padding:14px 18px;border-radius:14px;border:1px solid rgba(255,122,26,.4);background:linear-gradient(90deg,rgba(255,122,26,.14),rgba(15,27,49,.8));color:#fff}
.em-own>svg{color:#ff9a4d;flex:none}.em-own>div{flex:1;min-width:220px}.em-own b{display:block;font-size:17px}.em-own small{color:#a8b5cc;font-size:13.5px}
.em-mm{position:relative}
.em-mm-b>svg:first-child{color:#f59e0b}.em-mm-b .up{transform:rotate(180deg)}
.em-mm-l{position:absolute;right:0;top:calc(100% + 6px);z-index:60;width:min(600px,92vw);max-height:min(76vh,620px);overflow:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;padding:14px;border-radius:12px;border:1px solid rgba(148,163,184,.35);background:#0f1b31;box-shadow:0 20px 50px -12px rgba(0,0,0,.8)}
.em-mm-g{display:flex;flex-direction:column;gap:3px}
.em-mm-g small{color:#ffb37a;font-size:12.5px;font-weight:700;padding:0 10px 2px}
.em-mm-g button{display:flex;align-items:center;gap:8px;text-align:left;border:0;border-radius:8px;background:transparent;color:#dbe4f3;font-size:13.5px;font-weight:600;padding:5px 10px 5px 6px;cursor:pointer}
.em-mm-g button span{flex:1}.em-mm-g button em{font-style:normal;font-size:11.5px;color:#86efac}
.em-mm-g button:hover,.em-mm-g button:focus-visible{background:rgba(148,163,184,.16);outline:none}
.ex-ico{flex:none;width:47px;height:34px;padding:3px 4px;border-radius:8px;background:#0a1426;border:1px solid rgba(148,163,184,.2)}
.em-mm-g button.on .ex-ico{border-color:#ff9a4d}
.em-mm-g button.on{background:rgba(255,122,26,.2);color:#fff}
@media(max-width:700px){.em-mm-l{right:auto;left:0;grid-template-columns:1fr}.em-labbar-r{flex-wrap:wrap}}
.em-hb.own{border-color:rgba(255,122,26,.65);color:#ffb37a}
.em-design{display:flex;flex-direction:column;gap:10px;min-width:0}
.ed-bar{display:flex;flex-wrap:wrap;gap:8px 28px}
.ed-bar>div{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.ed-l{color:#a8b5cc;font-size:13px;font-weight:600;margin-right:3px}
.ed-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid rgba(148,163,184,.32);background:#101d36;color:#dbe4f3;font-size:13px;font-weight:600;cursor:pointer}
.ed-chip:hover:not(:disabled){border-color:#ff9a4d;color:#fff}.ed-chip:disabled{opacity:.4;cursor:not-allowed}
.ed-chip.on{background:#ff7a1a;border-color:#ff7a1a;color:#1a0d02}
.ed-chip.bad{border-color:rgba(248,113,113,.45);color:#fecaca}.ed-chip.bad.on{background:#dc2626;border-color:#dc2626;color:#fff}
.ed-chip.good{border-color:rgba(74,222,128,.6);color:#bbf7d0;background:rgba(20,83,45,.45)}
.ed-chip:focus-visible{outline:2px solid #fdba74;outline-offset:2px}
.ed-check{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;border:1px solid rgba(148,163,184,.3);background:#0f1b31;color:#dbe4f3;font-size:13.5px;line-height:1.45}
.ed-check>svg{flex:none}.ed-check.ok{border-color:rgba(74,222,128,.5);background:rgba(20,83,45,.32)}.ed-check.ok>svg{color:#4ade80}
.ed-check.bad{border-color:rgba(248,113,113,.55);background:rgba(127,29,29,.3)}.ed-check.bad>svg{color:#f87171}
.ed-msg{flex:1 1 340px;min-width:0}.ed-msg b{color:#fff}.ed-msg em{display:block;font-style:normal;color:#fde68a}
.ed-check ul{display:flex;flex-wrap:wrap;gap:4px 14px;list-style:none;margin:0;padding:0;font-size:12.5px;color:#a8b5cc}
.ed-check li,.ed-goals span{display:inline-flex;align-items:center;gap:5px}.ed-check li.ok,.ed-goals .ok{color:#86efac}.ed-check li.no{color:#fca5a5}
.ed-log{border:1px solid rgba(148,163,184,.2);border-radius:12px;background:#0f1b31;padding:9px 14px;font-size:13px;color:#a8b5cc}
.ed-goals{display:flex;align-items:center;gap:6px 18px;flex-wrap:wrap}.ed-goals b{color:#fff;font-size:14px}.ed-goals button{margin-left:auto}
.ed-log .em-scroll{margin-top:8px}
.ed-tag{padding:2px 9px;border-radius:999px;font-weight:700;font-size:12px}.ed-tag.ok{background:rgba(34,197,94,.2);color:#86efac}.ed-tag.bad{background:rgba(239,68,68,.2);color:#fca5a5}
.ow-tabs{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}
.ow-tabs button{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:10px;border:1px solid rgba(148,163,184,.28);background:#101d36;color:#cbd5e1;font-size:14px;font-weight:700;cursor:pointer}.ow-tabs small{color:#a8b5cc;font-weight:500;font-size:12.5px}
.ow-tabs button:hover{color:#fff;border-color:#ff9a4d}.ow-tabs .on{border-color:#ff7a1a;background:rgba(255,122,26,.14);color:#fff}.ow-tabs .on svg{color:#ff9a4d}
.eq-start{padding:7px 10px;border-radius:9px;border:1px solid #ff7a1a;background:#101d36;color:#fff;font-size:13.5px;font-weight:600;max-width:280px}
.eq-body{display:grid;grid-template-columns:216px minmax(0,1fr) 250px;gap:10px;height:clamp(460px,62vh,720px)}
.eq-list,.eq-side,.eq-stage{border:1px solid rgba(148,163,184,.2);border-radius:12px;background:#0f1b31;min-height:0}
.eq-list,.eq-side{overflow-y:auto;padding:12px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.35) transparent}
.eq h4{margin:0 0 8px;color:#fff;font-size:14px;font-weight:700}.eq h4 small{color:#a8b5cc;font-weight:500;font-size:12.5px;margin-left:4px}
.eq-list>div>div{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:14px}
.eq-list button{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;min-height:92px;padding:7px 4px;border-radius:10px;border:1px solid rgba(148,163,184,.2);background:#13223e;color:#dbe4f3;font-size:12px;font-weight:600;line-height:1.2;cursor:grab;text-align:center}
.eq-list button svg{width:100%;height:50px;pointer-events:none}.eq-list button:hover{border-color:#ff9a4d;color:#fff}
.eq-stage{display:flex;flex-direction:column;overflow:hidden}
.eq-tools{display:flex;align-items:center;gap:7px;padding:8px 12px;border-bottom:1px solid rgba(148,163,184,.16);color:#a8b5cc;font-size:13px}.eq-tools>span{margin-right:auto;display:inline-flex;align-items:center;gap:6px}.eq-tools b{color:#fdba74}
.eq-tools button{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.28);background:none;color:#dbe4f3;font-size:12.5px;font-weight:600;cursor:pointer}.eq-tools button:disabled{opacity:.35;cursor:default}.eq-tools button:hover:not(:disabled){border-color:#ff9a4d}
.eq-svg{flex:1;min-height:0;width:100%;display:block;touch-action:none;user-select:none;background:radial-gradient(900px 420px at 50% 40%,#16294c 0%,#0c1830 70%,#09111f 100%)}
.eq-it{cursor:grab}.eq-it:active{cursor:grabbing}.eq-sel{fill:rgba(255,154,77,.08);stroke:#ff9a4d;stroke-width:2;stroke-dasharray:6 4}
.eq-tag{fill:#fff;font-size:14px;font-weight:700;paint-order:stroke;stroke:#0c1830;stroke-width:4px}
.eq-cord{cursor:pointer}.eq-cord path{fill:none;stroke-linecap:round}.eq-cord .rl-flow{pointer-events:none}
.eq-t{cursor:crosshair;outline:none}.eq-t text{fill:#fff;font-size:12.5px;font-weight:800;paint-order:stroke;stroke:#0b1220;stroke-width:3.5px;pointer-events:none}
.eq-t:hover circle:nth-child(2),.eq-t:focus-visible circle:nth-child(2),.eq-t.on circle:nth-child(2){stroke:#fff;stroke-width:3px}.eq-t:hover rect,.eq-t:focus-visible rect,.eq-t.on rect{stroke:#ff9a4d;stroke-width:3px}
.eq-t.fit circle:nth-child(2),.eq-t.fit rect{stroke:#fdba74;stroke-width:2.5px}
.eq-side p{margin:0 0 10px;color:#a8b5cc;font-size:13px;line-height:1.5}.eq-side h4:not(:first-child){margin-top:18px;padding-top:14px;border-top:1px solid rgba(148,163,184,.18)}
.eq-f{display:block;color:#dbe4f3;font-size:13px;margin:0 0 12px}.eq-f select{display:block;width:100%;margin-top:5px;padding:7px 9px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:#0b1526;color:#fff;font-size:13px}
.eq-c{display:flex;align-items:center;gap:8px;color:#dbe4f3;font-size:13.5px;margin:10px 0;cursor:pointer}.eq-c input{width:16px;height:16px;accent-color:#ff7a1a}
.eq-m{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid rgba(148,163,184,.13);color:#cbd5e1;font-size:13px}.eq-m b{color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}.eq-m small{color:#a8b5cc;font-weight:600}
.eq-run{background:#16a34a!important;border-color:#22c55e!important;color:#fff!important}.eq-run.stop{background:#dc2626!important;border-color:#f87171!important}
.eq .ed-check{min-height:62px}
@container (max-width:1100px){.eq-body{grid-template-columns:190px minmax(0,1fr);height:auto}.eq-list{max-height:520px}.eq-side{grid-column:1/-1}}
@container (max-width:700px){.eq-body{grid-template-columns:minmax(0,1fr)}.eq-list{max-height:230px}.eq-list>div>div{grid-template-columns:repeat(3,1fr)}.eq-stage{overflow-x:auto}.eq-svg{width:900px;height:432px;flex:none}.eq-tools{flex-wrap:wrap}}
.em-lab.full .em-design{flex:1;min-height:0}
@media(min-width:1100px) and (min-height:620px){.em-lab.full .ow-tabs,.em-lab.full .ed-bar,.em-lab.full .ed-check,.em-lab.full .ed-log{flex:none}.em-lab.full .eq-body{flex:1;height:auto;min-height:0;grid-template-rows:minmax(0,1fr)}.em-lab.full .ow-tabs{margin-bottom:8px}.em-lab.full .ow-tabs button{padding:5px 12px}}
@media(min-width:1100px) and (min-height:620px){.em-lab.full .em-design>.cl{flex:1;min-height:0;display:flex;flex-direction:column}.em-lab.full .em-design>.cl .cl-body{flex:1;min-height:0;height:auto;grid-template-rows:minmax(0,1fr)}.em-lab.full .ed-log .em-scroll{max-height:120px;overflow:auto}}
.hw{margin-top:12px;border-top:1px solid rgba(148,163,184,.22);padding-top:14px;color:#dbe4f3;font-size:13.5px;line-height:1.5}
.hw.off{display:flex;align-items:center;gap:9px;color:#a8b5cc}
.hw.off svg,.hw-t svg{color:#ff9a4d;flex:none}
.hw-t{display:flex;align-items:center;gap:6px;color:#fff;font-size:15px;font-weight:700}.hw-t button:first-of-type{margin-left:auto}
.hw-t button{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:none;color:#cbd5e1;cursor:pointer;padding:0}.hw-t button svg{color:inherit}.hw-t button:hover{color:#fff;border-color:#ff9a4d}
.hw-line{height:2px;border-radius:2px;background:rgba(148,163,184,.2);margin:10px 0 12px;overflow:hidden}.hw-line i{display:block;height:100%;background:#ff7a1a;transition:width .5s}
.hw-say{min-height:112px;animation:hwin .45s ease-out}.hw-say b{display:block;color:#fff;font-size:15.5px;line-height:1.35}.hw-say p{margin:5px 0 0;font-size:14px;line-height:1.55}
@keyframes hwin{from{opacity:0;transform:translateY(6px)}}
.hw-key{display:flex;align-items:center;gap:7px;color:#a8b5cc;font-size:12px;margin-top:6px}.hw-key i{width:9px;height:9px;border-radius:50%;background:#fde047;box-shadow:0 0 7px #fde047}
.hw button:focus-visible{outline:2px solid #fdba74;outline-offset:2px}
.hw-glow rect{filter:blur(13px);opacity:.17;animation:hwglow .8s ease-out}
@keyframes hwglow{from{opacity:0}}
/* current and motors */
.rl-live{fill:none;stroke:#ffd24a;stroke-width:2.2;stroke-linejoin:round;stroke-dasharray:1 1;opacity:.5;filter:drop-shadow(0 0 3px #ffb300);animation:rlon .9s ease-out}
@keyframes rlon{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.rl-dots{animation:rlin .5s .7s ease-out backwards}.mt-in{animation:rlin 1s .9s ease-out backwards}
@keyframes rlin{from{opacity:0}}
.mt-hot{animation:mthot 1.1s ease-in-out infinite alternate}@keyframes mthot{from{filter:brightness(1)}to{filter:brightness(1.35) drop-shadow(0 0 4px #ffb46b)}}
.mt-ac{animation:mtac 1.11s linear infinite}@keyframes mtac{0%,100%{filter:brightness(1.35) drop-shadow(0 0 4px currentColor)}50%{filter:brightness(.5)}}
.mt-flux{animation:mtflux 1s linear infinite}@keyframes mtflux{to{stroke-dashoffset:-14}}
.mt-alt{animation:mtalt .9s ease-in-out infinite alternate}@keyframes mtalt{from{stroke-dashoffset:18}to{stroke-dashoffset:-18}}
.mt-spark{animation:mtspark .23s steps(2) infinite}@keyframes mtspark{50%{opacity:.15}}
@media(prefers-reduced-motion:reduce){.mt-hot,.mt-ac,.mt-flux,.mt-alt,.mt-spark,.rl-live{animation:none}.rl-dots{display:none}}
/* the guide opens over the whole screen, also over the full-screen lab (which is at 1500) */
.mx-drawer-back{position:fixed;z-index:1600}
.mx-drawer{position:fixed;z-index:1601}
@media(prefers-reduced-motion:reduce){.hw-glow rect,.hw-say{animation:none}}
.em-live .em-meas>div{padding-top:5px;padding-bottom:5px}
.pe-play{margin-top:10px;border:1px solid rgba(255,122,26,.28);background:rgba(15,27,49,.75);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:7px}
.pe-play-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pe-pb{width:30px;height:30px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.8);color:#e2e8f0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.pe-pb:hover{border-color:#ff7a1a;color:#ff9a4d}
.pe-pb.main{width:36px;height:36px;border-radius:50%;background:#ff7a1a;border-color:#ff7a1a;color:#fff}
.pe-scrub{flex:1;min-width:120px;accent-color:#ff7a1a;height:4px}
.pe-time{display:flex;flex-direction:column;line-height:1.15;min-width:84px}
.pe-time b{color:#ffb070;font-size:13px;font-variant-numeric:tabular-nums}
.pe-time em{font-style:normal;color:#94a3b8;font-size:11px;font-variant-numeric:tabular-nums}
.pe-speed{display:inline-flex;align-items:center;gap:6px;color:#94a3b8;font-size:12px}
.pe-speed select{background:#0b1528;color:#e2e8f0;border:1px solid rgba(148,163,184,.3);border-radius:7px;padding:4px 6px;font-size:12px}
.pe-now{display:flex;gap:7px;align-items:flex-start;color:#fde68a;font-size:13px;font-weight:600}
.pe-now svg{flex:none;margin-top:2px;color:#facc15}
.pe-event{color:#cbd5e1;font-size:12px}
.pe-event b{color:#94a3b8}
.pe-vals{display:flex;flex-wrap:wrap;gap:6px}
.pe-vals span{background:rgba(30,41,59,.85);border:1px solid rgba(148,163,184,.2);border-radius:999px;padding:3px 9px;font-size:11.5px;color:#94a3b8}
.pe-vals b{color:#e2e8f0;margin-left:3px;font-variant-numeric:tabular-nums}
`
