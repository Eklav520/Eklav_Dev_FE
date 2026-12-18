/* Styles for the Thermal & CFD and Manufacturing / CNC labs (prefixes tl- and cn-).
   Both workspaces use a dark "control room" palette whatever the portal theme. */
const BG = '#0a1222', PANEL = '#0f1b31', PANEL2 = '#13223d', LINE = 'rgba(148,163,184,.16)', TX = '#e2e8f0', MUTED = '#94a3b8', OR = '#ff7a1a'

export const PROC_CSS = `
.tl-body,.cn-body{display:grid;gap:10px;padding:10px;background:${BG};color:${TX};min-height:640px}
.tl-body{grid-template-columns:270px minmax(0,1fr) 300px}
.cn-body{grid-template-columns:262px minmax(0,1fr) 286px 236px}
.tl-side,.cn-gside{background:${PANEL};border:1px solid ${LINE};border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:9px;min-width:0;overflow:auto;max-height:860px}
.tl-side.right{gap:10px}
.tl-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:${BG};border:1px solid ${LINE};border-radius:11px;padding:3px}
.tl-seg button{border:0;background:transparent;color:${MUTED};font-size:12px;font-weight:800;padding:8px 6px;border-radius:8px;cursor:pointer;white-space:nowrap}
.tl-seg button.on{background:${OR};color:#fff;box-shadow:0 6px 16px -8px ${OR}}
.tl-form{display:flex;flex-direction:column;gap:8px}
.tl-f,.cn-row{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:#cbd5e1;margin:0}
.tl-f>span:first-child,.cn-row>span:first-child{flex:1;min-width:0}
.tl-body .mx-in,.cn-body .mx-in{background:${BG};color:${TX};border-color:rgba(148,163,184,.28);width:150px}
.tl-body .mx-in option,.cn-body .mx-in option{background:#0f172a;color:${TX}}
.tl-body .mx-num,.cn-body .mx-num{background:${BG};border-color:rgba(148,163,184,.28);width:118px}
.tl-body .mx-num input,.cn-body .mx-num input{color:${TX}}
.tl-body .mx-num em,.cn-body .mx-num em{color:${MUTED}}
.mx-num.off{opacity:.4}
.tl-radios{display:flex;gap:10px}
.tl-radios label{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:${TX};margin:0;cursor:pointer;white-space:nowrap}
.tl-radios input,.cn-ops input,.cn-chk input{accent-color:${OR}}
.tl-info{display:flex;justify-content:space-between;font-size:12px;color:${MUTED};border-top:1px dashed ${LINE};padding-top:7px}
.tl-info b{color:${TX}}
.tl-models{display:flex;flex-direction:column;gap:4px;background:${BG};border:1px solid ${LINE};border-radius:10px;padding:9px 10px;margin-top:4px}
.tl-models b{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#fdba74}
.tl-models span{font-size:11.5px;color:${MUTED};line-height:1.4}
.tl-body .mx-muted,.cn-body .mx-muted{color:${MUTED}}
.tl-err{background:rgba(127,29,29,.5);border:1px solid rgba(248,113,113,.45);color:#fecaca;border-radius:10px;padding:8px 10px;font-size:12px;display:flex;flex-direction:column;gap:3px}
.tl-warn{background:rgba(120,53,15,.45);border:1px solid rgba(251,191,36,.35);color:#fde68a;border-radius:10px;padding:8px 12px;font-size:12px;display:flex;flex-direction:column;gap:3px}
.tl-run{margin-top:auto;display:flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:11px;padding:12px;font-size:14px;font-weight:800;color:#fff;cursor:pointer;background:linear-gradient(180deg,#ff8a3d,#f06400);box-shadow:0 10px 24px -10px rgba(255,107,0,.8)}
.tl-run:hover:not(:disabled){filter:brightness(1.07)}
.tl-run:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}

/* centre */
.tl-main{display:flex;flex-direction:column;gap:10px;min-width:0;padding:0!important;margin:0}
.tl-vtabs{display:flex;gap:4px;padding:5px;background:${PANEL};border:1px solid ${LINE};border-radius:12px}
.tl-vtabs button{flex:1 1 0;min-width:0;border:0;background:transparent;color:#cbd5e1;font-size:12.5px;font-weight:700;height:36px;padding:0 10px;border-radius:8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .15s,color .15s}
.tl-vtabs button:hover{background:rgba(255,255,255,.05);color:#fff}
.tl-vtabs button.on{background:${OR};color:#fff;box-shadow:0 6px 16px -8px ${OR}}
.tl-view{position:relative;flex:1;min-height:420px;border:1px solid ${LINE};border-radius:14px;overflow:hidden;
  background:radial-gradient(700px 380px at 50% 40%,#16284a 0%,#0b1426 65%,#080f1d 100%);display:flex;align-items:center;justify-content:center}
.tl-view.stale .tl-iso,.tl-view.stale .tl-plan{opacity:.55;filter:saturate(.6)}
.tl-iso{width:100%;height:100%;max-height:520px;padding:10px 120px 10px 10px}
.tl-iso-lbl{fill:${MUTED};font-size:6px;font-weight:700}
.tl-ax{font-size:6px;font-weight:800}
.tl-flow{fill:none;stroke:#bae6fd;stroke-width:.85;opacity:.35;stroke-dasharray:6 4}
.tl-flow.run{opacity:.7;animation:tlFlow linear infinite}
@keyframes tlFlow{to{stroke-dashoffset:-20}}
.tl-legend{position:absolute;right:14px;top:50%;transform:translateY(-50%);background:rgba(8,15,29,.75);border:1px solid ${LINE};border-radius:10px;padding:8px 10px;backdrop-filter:blur(4px)}
.tl-legend b{display:block;font-size:10.5px;color:${TX};margin-bottom:6px;white-space:nowrap}
.tl-legend-in{display:flex;gap:6px;height:220px}
.tl-legend .bar{width:14px;border-radius:3px;border:1px solid rgba(255,255,255,.25)}
.tl-legend .tk{display:flex;flex-direction:column;justify-content:space-between;font-size:10.5px;color:#cbd5e1;font-variant-numeric:tabular-nums}
.tl-legend .tk i{font-style:normal}
.tl-hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;background:rgba(8,15,29,.85);border:1px solid rgba(255,122,26,.4);color:#fed7aa;font-size:12.5px;border-radius:999px;padding:7px 14px;white-space:nowrap}
.tl-hint.bad{position:static;transform:none;border-color:rgba(248,113,113,.5);color:#fecaca;white-space:normal;max-width:80%;border-radius:12px}
.tl-hint b{color:#fff}
.tl-stale{position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;background:rgba(120,53,15,.85);color:#fef3c7;font-size:12px;border-radius:999px;padding:5px 6px 5px 14px;white-space:nowrap}
.tl-stale button{border:0;background:${OR};color:#fff;font-weight:800;font-size:11.5px;border-radius:999px;padding:4px 11px;cursor:pointer}
.tl-solving{position:absolute;inset:auto 0 0 0;display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(8,15,29,.85);color:#7dd3fc;font-size:12.5px;font-weight:700;padding:9px;font-variant-numeric:tabular-nums}
.tl-plan{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:14px 130px 14px 14px}
.tl-plan svg{width:100%;height:100%;max-height:470px}
.tl-plan-t{fill:#e2e8f0;font-size:5px;font-weight:800}
.tl-vec{stroke:#fff;stroke-width:.55;opacity:.85}
.tl-stream{stroke-dasharray:5 3;animation:tlFlow linear infinite;opacity:.95}
.tl-strip{display:flex;align-items:center;gap:14px;background:${PANEL};border:1px solid ${LINE};border-radius:12px;padding:8px 12px;flex-wrap:wrap}
.tl-strip-res{display:flex;flex-direction:column;gap:2px;flex:1;min-width:170px}
.tl-strip small,.tl-strip-kv small{font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#64748b}
.tl-strip-res em{color:#64748b;font-style:normal}
.tl-resid{width:100%;height:42px;display:block}
.tl-resid .gl,.tl-chart .gl{stroke:rgba(148,163,184,.16);stroke-width:1}
.tl-strip-kv{display:flex;flex-direction:column;gap:2px;min-width:110px}
.tl-strip-kv b{font-size:12.5px;color:${TX};font-variant-numeric:tabular-nums}

/* right */
.tl-ph{font-size:14px;font-weight:800;color:#fff;margin-top:2px}
.tl-kpis{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tl-kpi{display:flex;align-items:center;gap:9px;background:${PANEL2};border:1px solid ${LINE};border-radius:11px;padding:10px;min-width:0;position:relative;overflow:hidden}
.tl-kpi::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--c)}
.tl-kpi>svg{color:var(--c);flex:none}
.tl-kpi>div{min-width:0}
.tl-kpi small{display:block;font-size:10.5px;color:${MUTED};font-weight:700;line-height:1.25;margin-bottom:2px}
.tl-kpi b{display:block;font-size:16px;font-weight:900;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
.tl-kpi b em{font-style:normal;font-size:11px;color:${MUTED};font-weight:700}
.tl-card{background:${PANEL2};border:1px solid ${LINE};border-radius:12px;padding:10px}
.tl-card-h{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:800;color:#fff;margin-bottom:6px}
.tl-card-h span{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;color:${MUTED};font-weight:700}
.tl-card-h i{display:inline-block;width:12px;height:2px;border-radius:2px}
.tl-card-h i.fd{background:${OR}}.tl-card-h i.ex{background:repeating-linear-gradient(90deg,#94a3b8 0 3px,transparent 3px 5px)}
.tl-card-h button{border:1px solid ${LINE};background:transparent;color:${MUTED};border-radius:7px;width:26px;height:24px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.tl-card-h button:hover{color:#fff;border-color:${OR}}
.tl-chart{width:100%;display:block}
.tl-chart.wide{max-height:240px}
.tl-chart .tk{fill:#94a3b8;font-size:9px;font-variant-numeric:tabular-nums}
.tl-chart .ax{fill:#94a3b8;font-size:9.5px;font-weight:700}
.tl-empty{height:120px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;border:1px dashed ${LINE};border-radius:9px}
.tl-body .mx-res,.cn-body .mx-res{border-color:${LINE}}
.tl-body .mx-res div,.cn-body .mx-res div{border-color:${LINE};color:${MUTED}}
.tl-body .mx-res b,.cn-body .mx-res b{color:${TX}}
.tl-body .mx-res b.bad,.cn-body .mx-res b.bad{color:#f87171}
.tl-body .mx-chk,.cn-body .mx-chk{border-color:${LINE}}
.tl-body .mx-chk .mx-sub,.cn-body .mx-chk .mx-sub{color:${MUTED}}
.tl-body .mx-chk>div:not(.mx-sub),.cn-body .mx-chk>div:not(.mx-sub){color:${MUTED}}
.tl-body .mx-chk>div.ok,.cn-body .mx-chk>div.ok{color:${TX}}
.tl-body .mx-chk>div i,.cn-body .mx-chk>div i{border-color:rgba(148,163,184,.4)}
.mx-an .tl-chart .tk,.mx-an .tl-chart .ax{fill:#64748b}
.mx-an .tl-chart .gl{stroke:rgba(148,163,184,.25)}
.mx-an .tl-empty{color:var(--dash-gray,#64748b)}
.tl-lg{display:inline-flex;align-items:center;gap:6px;margin-left:12px;text-transform:none;letter-spacing:0;font-weight:700}
.tl-lg i{display:inline-block;width:14px;height:3px;border-radius:2px}.tl-lg i.t{background:#f97316}.tl-lg i.p{background:repeating-linear-gradient(90deg,#0ea5e9 0 4px,transparent 4px 6px)}

/* ── CNC ── */
.cn-h{font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#fdba74;margin-top:6px;border-top:1px solid ${LINE};padding-top:9px}
.cn-pair{display:inline-flex;gap:5px}
.cn-ops{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.cn-ops label{display:flex;align-items:center;gap:6px;font-size:12px;color:#cbd5e1;margin:0;cursor:pointer;background:${BG};border:1px solid ${LINE};border-radius:8px;padding:6px 7px}
.cn-ops label.on{border-color:rgba(255,122,26,.55);color:#fff;background:rgba(255,122,26,.1)}
.cn-dims{display:flex;flex-direction:column;gap:6px}
.cn-dims:empty{display:none}
.cn-chk{display:flex;align-items:center;gap:7px;font-size:12px;color:#cbd5e1;margin:0;cursor:pointer}
.cn-vc{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;font-size:12px;color:#fecaca;background:rgba(127,29,29,.35);border:1px solid rgba(248,113,113,.35);border-radius:9px;padding:7px 10px}
.cn-vc.ok{color:#bbf7d0;background:rgba(20,83,45,.35);border-color:rgba(74,222,128,.35)}
.cn-vc b{color:#fff}
.cn-vc small{width:100%;font-size:10.5px;opacity:.8}
.cn-editor{display:flex;flex-direction:column;gap:6px;min-height:0}
.cn-editor-acts{display:flex;align-items:center;gap:6px;font-size:11px;color:${MUTED}}
.cn-editor-acts span{flex:1}
.cn-editor-acts button{border:1px solid ${LINE};background:${BG};color:#cbd5e1;border-radius:7px;width:28px;height:26px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cn-editor-acts button:hover{border-color:${OR};color:#fff}
.cn-gcode{font-family:"Cascadia Code","Fira Code",Consolas,monospace;font-size:11.5px;line-height:1.65;background:#060c18;border:1px solid ${LINE};border-radius:10px;padding:6px 0;overflow:auto;max-height:520px;flex:1}
.cn-gcode.tall{max-height:560px}
.cn-gcode>div{display:flex;gap:8px;padding:0 8px;white-space:pre;border-left:2px solid transparent}
.cn-gcode>div.past{opacity:.55}
.cn-gcode>div.on{background:rgba(255,122,26,.16);border-left-color:${OR};opacity:1}
.cn-gcode em{font-style:normal;color:#475569;min-width:20px;text-align:right;user-select:none}
.cn-gcode code{color:#e2e8f0;font:inherit;background:none;padding:0}
.cn-gcode .n{color:#64748b}.cn-gcode .g{color:#60a5fa;font-weight:700}.cn-gcode .m{color:#f87171;font-weight:700}.cn-gcode .t{color:#c084fc;font-weight:700}
.cn-gcode .xz{color:#4ade80}.cn-gcode .fs{color:#fbbf24}.cn-gcode .cm{color:#22c55e;opacity:.7;font-style:italic}
.cn-gside{padding:10px}
.cn-gside .cn-gcode{max-height:none}
.cn-view{min-height:400px}
.cn-lathe{width:100%;height:100%;max-height:470px}
.cn-coolant{stroke:#38bdf8;stroke-width:1.6;stroke-dasharray:2 2.4;animation:tlFlow .35s linear infinite;opacity:.85}
.cn-lbl{fill:#4ade80;font-size:4.2px;font-weight:800}
.cn-dro{position:absolute;top:10px;left:10px;display:flex;gap:4px;font-family:"Cascadia Code",Consolas,monospace;font-size:11.5px}
.cn-dro span{background:rgba(6,12,24,.82);border:1px solid ${LINE};border-radius:7px;padding:3px 8px;color:#a5f3fc;font-variant-numeric:tabular-nums}
.cn-dro em{font-style:normal;color:#fdba74;font-weight:800;margin-right:5px}
.cn-pathbox{width:100%;height:100%;display:flex;flex-direction:column;padding:14px}
.cn-pathbox .cn-path{flex:1;min-height:0}
.cn-path{width:100%;display:block}
.cn-path.sm{height:150px;background:#060c18;border-radius:9px;border:1px solid ${LINE}}
.cn-path .stock{fill:rgba(148,163,184,.08);stroke:rgba(148,163,184,.35);stroke-width:.3;stroke-dasharray:1.5 1}
.cn-path .part{fill:rgba(148,163,184,.18);stroke:#e2e8f0;stroke-width:.45}
.cn-path .axis{stroke:#f59e0b;stroke-width:.25;stroke-dasharray:3 1 .6 1}
.cn-path line.rapid{stroke:#f43f5e;stroke-width:.35;stroke-dasharray:1.2 .8}
.cn-path line.cut{stroke:#22d3ee;stroke-width:.5}
.cn-path line.thread{stroke:#c084fc;stroke-width:.5}
.cn-path line.ghost{opacity:.18}
.cn-path .tip{fill:${OR};stroke:#fff;stroke-width:.3}
.cn-path .lbl{fill:#64748b;font-size:2.6px;font-weight:700}
.cn-path-lg{display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:center;font-size:11.5px;color:${MUTED};padding-top:8px}
.cn-path-lg span{display:inline-block;width:16px;height:3px;border-radius:2px;margin-left:8px}
.cn-path-lg .r{background:repeating-linear-gradient(90deg,#f43f5e 0 3px,transparent 3px 5px)}.cn-path-lg .c{background:#22d3ee}.cn-path-lg .th{background:#c084fc}.cn-path-lg .p{background:#e2e8f0}
.cn-deck{display:flex;align-items:center;gap:8px;background:${PANEL};border:1px solid ${LINE};border-radius:12px;padding:8px 10px;flex-wrap:wrap}
.cn-deck .go{width:36px;height:34px;border-radius:9px;border:0;background:${OR};color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 14px rgba(255,107,0,.35)}
.cn-deck .go:disabled{opacity:.45;box-shadow:none}
.cn-deck .sq{width:34px;height:34px;border-radius:9px;border:1px solid rgba(148,163,184,.28);background:rgba(255,255,255,.04);color:#e2e8f0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cn-deck .sq:disabled{opacity:.4}
.cn-scrub{flex:1;min-width:140px;-webkit-appearance:none;appearance:none;height:6px;border-radius:999px;background:linear-gradient(90deg,${OR} var(--p),rgba(148,163,184,.22) var(--p));outline:none;cursor:pointer}
.cn-scrub::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;border-radius:50%;background:#fff;border:3px solid ${OR};box-shadow:0 0 0 3px rgba(255,122,26,.25)}
.cn-scrub::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#fff;border:3px solid ${OR}}
.cn-sheet{width:100%;height:100%;overflow:auto;padding:14px;align-self:stretch}
.cn-sheet table{width:100%;border-collapse:collapse;font-size:12px;color:${TX}}
.cn-sheet th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.04em;color:${MUTED};font-weight:800;padding:8px;border-bottom:1px solid ${LINE};background:rgba(148,163,184,.06);white-space:nowrap}
.cn-sheet td{padding:8px;border-bottom:1px solid ${LINE};font-variant-numeric:tabular-nums;white-space:nowrap}
.cn-sheet td.bad{color:#f87171;font-weight:800}
.cn-sheet tfoot td{color:${MUTED};border-bottom:0}
.cn-sheet tfoot b{color:#fff}
.cn-tbar{display:inline-block;width:60px;height:5px;border-radius:999px;background:rgba(148,163,184,.18);margin-right:8px;vertical-align:middle;overflow:hidden}
.cn-tbar i{display:block;height:100%;background:${OR};border-radius:999px}
.cn-removal{width:100%;height:100%;overflow:auto;padding:14px;display:grid;grid-template-columns:1.4fr 1fr;gap:12px;align-self:stretch}
.cn-removal .mx-card{background:${PANEL2};border-color:${LINE};color:${TX}}
.cn-removal .mx-sub{color:${MUTED}}
.cn-bars{display:flex;flex-direction:column;gap:8px}
.cn-bars>div{display:grid;grid-template-columns:100px 1fr 46px;align-items:center;gap:8px;font-size:12px;color:#cbd5e1}
.cn-bars i{display:block;height:10px;border-radius:5px;background:linear-gradient(90deg,#ff7a1a,#fbbf24);min-width:2px}
.cn-bars b{text-align:right;color:#fff;font-variant-numeric:tabular-nums}

@media (max-width:1560px){
  .cn-body{grid-template-columns:250px minmax(0,1fr) 280px}
  .cn-gside{grid-column:1/-1;max-height:300px}
}
@media (max-width:1250px){
  .tl-body,.cn-body{grid-template-columns:240px minmax(0,1fr)}
  .tl-side.right{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));max-height:none}
  .cn-removal{grid-template-columns:1fr}
}
@media (max-width:860px){
  .tl-body,.cn-body{grid-template-columns:1fr}
  .tl-iso{padding-right:10px}.tl-plan{padding-right:14px}
  .tl-legend{position:static;transform:none;margin:8px}
  .tl-vtabs{flex-wrap:wrap}.tl-vtabs button{flex:1 1 45%}
}
`
