import { MX_DIALOG_CSS } from './MxDialog'
import { PROC_CSS } from './ProcStyles'
/* Styles for the Mechanical Engineering virtual labs (prefix mx-). Uses the portal's --dash-* theme vars. */
const BG = 'var(--dash-page-bg, #f5f7fb)'
const CARD = 'var(--dash-card-bg, #ffffff)'
const BORDER = 'var(--dash-border, #e2e8f0)'
const TEXT = 'var(--dash-text, #0f172a)'
const GRAY = 'var(--dash-gray, #64748b)'
const OR = '#ff7a1a'

const css = `
.mx-page{min-height:100vh;background:${BG};color:${TEXT};padding:20px 22px 40px;font-family:Inter,"Segoe UI",system-ui,sans-serif}
.mx-page *{box-sizing:border-box}
.spin{animation:mxSpin 1s linear infinite}@keyframes mxSpin{to{transform:rotate(360deg)}}

/* hero */
.mx-hero{position:relative;overflow:hidden;border-radius:20px;padding:26px 32px;min-height:170px;display:flex;align-items:center;color:#fff;margin-bottom:16px;
  background:radial-gradient(420px 240px at 82% 55%,rgba(255,122,26,.3),transparent 70%),linear-gradient(120deg,#0b1222 0%,#16233b 58%,#2d1a0c 100%);box-shadow:0 18px 40px -24px rgba(15,23,42,.8)}
.mx-hero-bg{position:absolute;inset:0;background-image:linear-gradient(rgba(148,163,184,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(148,163,184,.07) 1px,transparent 1px);background-size:26px 26px;mask-image:linear-gradient(90deg,transparent 20%,#000 75%);pointer-events:none}
.mx-hero-txt{position:relative;z-index:1;max-width:640px}
.mx-eyebrow{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#fdba74;background:rgba(255,122,26,.14);border:1px solid rgba(255,122,26,.35);border-radius:999px;padding:5px 12px;margin-bottom:10px}
.mx-hero h1{margin:0;font-size:30px;font-weight:900;line-height:1.15;color:#fff}
.mx-hero h1 em{font-style:normal;color:#ff8a3d}
.mx-hero-tag{margin:8px 0 0;font-size:14.5px;color:#cbd5e1;font-weight:600;letter-spacing:.02em}
.mx-hero-tag i{font-style:normal;color:#ff8a3d;margin:0 6px}
.mx-hero-stats{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.mx-hero-stats span{font-size:12.5px;color:#cbd5e1;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:5px 12px}
.mx-hero-stats b{color:#fff;margin-right:3px}
.mx-hero-art{position:absolute;right:30px;top:50%;transform:translateY(-50%);height:168px;z-index:1;filter:drop-shadow(0 12px 22px rgba(0,0,0,.5))}
.spin-a{animation:mxSpin 14s linear infinite}.spin-b{animation:mxSpin 7s linear infinite reverse}.spin-b2{animation:mxSpin 10.5s linear infinite reverse}.spin-c{animation:mxSpin 20s linear infinite}
@media (prefers-reduced-motion:reduce){.spin-a,.spin-b,.spin-b2,.spin-c{animation:none}}
@media (max-width:1000px){.mx-hero-art{display:none}}

/* nav */
.mx-nav{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;background:${CARD};border:1px solid ${BORDER};border-radius:14px;padding:5px;margin-bottom:18px;box-shadow:0 6px 18px -14px rgba(15,23,42,.35)}
.mx-nav-b{position:relative;display:flex;align-items:center;justify-content:center;gap:7px;min-width:0;border:0;background:transparent;color:${GRAY};font-weight:700;font-size:13px;padding:10px 10px;border-radius:10px;cursor:pointer;transition:background .15s,color .15s}
.mx-nav-b .ic{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:rgba(148,163,184,.14);color:${GRAY};flex:none;transition:inherit}
.mx-nav-b .lb{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mx-nav-b:hover{color:${TEXT};background:rgba(148,163,184,.1)}
.mx-nav-b:hover .ic{color:${OR};background:rgba(255,122,26,.12)}
.mx-nav-b.on{background:linear-gradient(180deg,#ff8a3d,#f06400);color:#fff;box-shadow:0 8px 18px -10px ${OR}}
.mx-nav-b.on .ic{background:rgba(255,255,255,.22);color:#fff}
.mx-nav-b small{font-size:10px;font-weight:800;letter-spacing:.02em;background:rgba(148,163,184,.2);color:${GRAY};border-radius:999px;padding:1px 7px;flex:none}
.mx-nav-b.on small{background:rgba(255,255,255,.25);color:#fff}
.mx-nav-b small.n{background:rgba(255,122,26,.14);color:${OR}}
.mx-nav-b.on small.n{background:rgba(255,255,255,.25);color:#fff}
@media (max-width:1280px){.mx-nav{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (max-width:700px){.mx-nav{grid-template-columns:repeat(2,minmax(0,1fr))}}
.mx-chips{display:flex;gap:6px;flex-wrap:wrap}
.mx-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid ${BORDER};background:${CARD};color:${GRAY};font-weight:700;font-size:12.5px;padding:6px 12px;border-radius:999px;cursor:pointer}
.mx-chip i{font-style:normal;font-size:10.5px;background:rgba(148,163,184,.18);border-radius:999px;padding:0 6px}
.mx-chip:hover{border-color:${OR};color:${TEXT}}
.mx-chip.on{background:${OR};border-color:${OR};color:#fff}.mx-chip.on i{background:rgba(255,255,255,.25)}

.mx-flash{display:flex;align-items:center;gap:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:10px;padding:9px 14px;font-size:13px;margin-bottom:12px}
.mx-flash.ok{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}

/* buttons */
.mx-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid ${OR};background:${OR};color:#fff;font-weight:700;font-size:12.5px;padding:8px 14px;border-radius:9px;cursor:pointer;white-space:nowrap}
.mx-btn:hover:not(:disabled){filter:brightness(1.06)}
.mx-btn:disabled{opacity:.5;cursor:not-allowed}
.mx-btn.ghost{background:${CARD};color:${TEXT};border-color:${BORDER}}
.mx-btn.ghost:hover:not(:disabled){border-color:${OR};color:${OR}}
.mx-btn.sm{padding:5px 11px;font-size:12px}
.mx-btn.wide{width:100%;margin-top:8px}
.mx-btn.danger{color:#dc2626}
.mx-acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mx-link{border:0;background:none;color:${GRAY};font-size:12px;text-decoration:underline;cursor:pointer;padding:0}
.mx-icon-b{border:0;background:none;color:${GRAY};cursor:pointer;padding:6px;border-radius:7px}
.mx-icon-b:hover{color:#dc2626;background:#fef2f2}

/* overview */
.mx-sec-h{display:flex;align-items:center;justify-content:space-between;margin:6px 0 12px}
.mx-sec-h h2{margin:0;font-size:17px;font-weight:800;color:${TEXT}}
.mx-mods{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-bottom:16px}
.mx-mod{background:${CARD};border:1px solid ${BORDER};border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:transform .2s,box-shadow .2s}
.mx-mod:not(.soon):hover{transform:translateY(-3px);box-shadow:0 16px 30px -18px rgba(15,23,42,.45)}
.mx-mod-img{position:relative;aspect-ratio:200/110;background:#0b1324;overflow:hidden;margin:10px 10px 0;border-radius:12px}
.mx-mod-art{display:block;width:100%;height:100%;overflow:visible}
.mx-mod.soon .mx-mod-art{filter:grayscale(.6) brightness(.8)}
.mx-soon{position:absolute;top:10px;right:10px;display:inline-flex;align-items:center;gap:5px;background:rgba(15,23,42,.75);color:#fde68a;border:1px solid rgba(250,204,21,.4);font-size:10.5px;font-weight:800;border-radius:999px;padding:3px 9px}
.mx-mod-b{padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px;flex:1}
.mx-mod-b h3{margin:0;font-size:14.5px;font-weight:800;display:flex;align-items:center;gap:7px;color:${TEXT}}
.mx-mod-b h3 svg{color:${OR}}
.mx-mod-b p{margin:0;font-size:12.5px;color:${GRAY};line-height:1.5;flex:1}
.mx-mod-b .mx-btn{align-self:flex-start}
.mx-row2{display:grid;grid-template-columns:1fr 1.3fr;gap:16px;margin-bottom:16px}
.mx-card{background:${CARD};border:1px solid ${BORDER};border-radius:16px;padding:16px 18px}
.mx-sub{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:${GRAY};margin-bottom:10px;display:flex;align-items:center;gap:8px}
.mx-sub em{font-style:normal;margin-left:auto;color:${OR}}
.mx-prog-in{display:flex;align-items:center;gap:18px}
.mx-ring{width:92px;height:92px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.mx-ring span{width:72px;height:72px;border-radius:50%;background:${CARD};display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:900;color:${TEXT}}
.mx-prog-in b{font-size:14.5px;color:${TEXT}}
.mx-prog-in p{margin:2px 0 8px;font-size:12.5px;color:${GRAY}}
.mx-prog-split{display:flex;gap:8px}
.mx-prog-split span{font-size:11.5px;font-weight:700;background:rgba(148,163,184,.14);border-radius:999px;padding:3px 10px;color:${TEXT}}
.mx-next{display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px solid ${BORDER}}
.mx-next:first-of-type{border-top:0}
.mx-next .ic{width:34px;height:34px;border-radius:10px;background:rgba(255,122,26,.12);color:${OR};display:flex;align-items:center;justify-content:center;flex-shrink:0}
.mx-next div{flex:1;min-width:0}
.mx-next b{display:block;font-size:13px;color:${TEXT}}
.mx-next small{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:${GRAY}}
.mx-exps{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.mx-exp{position:relative;text-align:left;background:${CARD};border:1px solid ${BORDER};border-radius:14px;padding:14px 16px;cursor:pointer;display:flex;flex-direction:column;gap:6px;font:inherit;color:inherit;transition:border-color .15s,transform .15s}
.mx-exp:hover{border-color:${OR};transform:translateY(-2px)}
.mx-exp .lab{align-self:flex-start;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;border-radius:999px;padding:2px 9px}
.mx-exp .lab.cad{background:#eff6ff;color:#1d4ed8}.mx-exp .lab.sim{background:#fff7ed;color:#c2410c}.mx-exp .lab.thermal{background:#fef2f2;color:#b91c1c}.mx-exp .lab.cnc{background:#f0fdf4;color:#15803d}
.mx-mode-note{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 16px;padding:11px 16px;border-radius:12px;border:1px solid #bae6fd;background:#f0f9ff;color:#334155;font-size:13.5px;line-height:1.45}
.mx-mode-note>svg{flex:0 0 auto;color:#0284c7}
.mx-mode-note>span{flex:1 1 320px;min-width:0}
.mx-mode-note b{color:${TEXT}}
.mx-mode-note.is-exp{border-color:#fed7aa;background:#fff7ed}
.mx-mode-note.is-exp>svg{color:#ea580c}
.mx-mode-link{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-weight:700;font-size:13px;color:#0369a1;text-decoration:none;padding:7px 12px;border-radius:9px;border:1px solid #7dd3fc;background:${CARD}}
.mx-mode-link:hover{background:#e0f2fe}
.mx-mode-note.is-exp .mx-mode-link{color:#c2410c;border-color:#fdba74}
.mx-mode-note.is-exp .mx-mode-link:hover{background:#ffedd5}
.mx-ip-head{display:flex;align-items:center;gap:10px;margin:4px 0 12px}
.mx-ip-head>b{font-size:17px;color:${TEXT}}
.mx-ip-head>small{background:#e2e8f0;color:#334155;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}
.mx-ip-head select{margin-left:auto;border:1px solid ${BORDER};border-radius:10px;padding:8px 12px;font-size:13.5px;background:${CARD};color:${TEXT}}
.mx-ip-list{display:flex;flex-direction:column;gap:12px}
.mx-ip-card{display:flex;align-items:center;gap:18px;background:${CARD};border:1px solid ${BORDER};border-radius:14px;padding:16px 20px;cursor:pointer;box-shadow:0 1px 3px rgba(15,23,42,.04);transition:box-shadow .15s,border-color .15s}
.mx-ip-card:hover,.mx-ip-card:focus-visible{border-color:#fed7aa;box-shadow:0 6px 18px rgba(249,115,22,.08);outline:none}
.mx-ip-img{flex-shrink:0;width:132px;height:99px;border-radius:12px;object-fit:cover;background:#e2e8f0}
.mx-ip-img.is-icon{display:grid;place-items:center}
.mx-ip-img.is-icon.cad{background:#eff6ff;color:#1d4ed8}.mx-ip-img.is-icon.sim{background:#fff7ed;color:#c2410c}.mx-ip-img.is-icon.thermal{background:#fef2f2;color:#b91c1c}.mx-ip-img.is-icon.cnc{background:#f0fdf4;color:#15803d}
.mx-ip-img.is-pending{animation:mx-ip-pulse 1.6s ease-in-out infinite}
@keyframes mx-ip-pulse{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.mx-ip-img.is-pending{animation:none}}
.mx-ip-main{flex:1 1 0;min-width:0}
.mx-ip-main h4{margin:0 0 7px;font-size:16px;font-weight:700;color:${TEXT}}
.mx-ip-tags{display:flex;gap:6px;flex-wrap:wrap}
.mx-ip-tag{font-size:11px;font-weight:700;padding:3px 10px;border-radius:6px;background:#fff7ed;color:#c2410c}
.mx-ip-tag.cad{background:#eff6ff;color:#1d4ed8}.mx-ip-tag.sim{background:#fff7ed;color:#c2410c}.mx-ip-tag.thermal{background:#fef2f2;color:#b91c1c}.mx-ip-tag.cnc{background:#f0fdf4;color:#15803d}
.mx-ip-tag.lv{background:#f1f5f9;color:#475569}.mx-ip-tag.lv.basic{background:#dcfce7;color:#15803d}.mx-ip-tag.lv.intermediate{background:#fef9c3;color:#a16207}.mx-ip-tag.lv.advanced{background:#fee2e2;color:#b91c1c}
.mx-ip-main p{margin:8px 0 0;font-size:13px;line-height:1.5;color:${GRAY};max-width:600px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mx-ip-done{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12px;color:${GRAY}}
.mx-ip-done b{color:#15803d}
.mx-ip-col{flex:0 0 160px;align-self:stretch;display:flex;align-items:center;gap:10px;padding:0 18px;border-left:1px solid ${BORDER};color:${GRAY}}
.mx-ip-col small{display:block;font-size:11.5px;color:${GRAY}}
.mx-ip-col b{display:block;font-size:14px;color:${TEXT}}
.mx-ip-st.new{color:#94a3b8!important}.mx-ip-st.wip{color:#b45309!important}.mx-ip-st.done{color:#15803d!important}
.mx-ip-act{flex:0 0 220px;align-self:stretch;display:flex;align-items:center;padding-left:18px;border-left:1px solid ${BORDER}}
.mx-ip-act .mx-btn{width:100%;padding:11px 14px;font-size:13.5px}
@media(max-width:1100px){.mx-ip-card{flex-wrap:wrap}.mx-ip-main{flex:1 1 calc(100% - 160px)}.mx-ip-col,.mx-ip-act{flex:1 1 auto;border-left:0;padding:0}.mx-ip-act .mx-btn{width:auto}}
@media(max-width:600px){.mx-ip-img{width:100%;height:auto;aspect-ratio:16/9}}
.mx-exp .done{position:absolute;top:12px;right:12px;display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;color:#16a34a}
.mx-exp b{font-size:13.5px;color:${TEXT}}
.mx-exp p{margin:0;font-size:12px;color:${GRAY};line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mx-exp small{font-size:11px;color:${GRAY}}
.mx-soonbox{display:flex;gap:24px;align-items:center;background:${CARD};border:1px solid ${BORDER};border-radius:16px;padding:22px}
.mx-soonbox svg{width:280px;border-radius:12px;flex-shrink:0}
.mx-soonbox h2{margin:0 0 6px;font-size:18px}
.mx-soonbox p{margin:0 0 14px;color:${GRAY};font-size:13px}

/* experiment bar & brief */
.mx-expbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px}
.mx-full{position:fixed;inset:0;z-index:1500;isolation:isolate;background:${BG};display:flex;flex-direction:column}
.mx-full>.mx-expbar{margin:0;padding:10px 18px;background:linear-gradient(100deg,#0b1224,#13203d 60%,#3a2412);color:#fff;box-shadow:0 2px 12px rgba(15,23,42,.25);flex:none}
.mx-full>.mx-expbar .mx-labname{color:#fff;display:inline-flex;align-items:center;gap:8px}
.mx-labico{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:#ff6b00;color:#fff}
.mx-full>.mx-expbar .mx-exp-pick{color:#cbd5e1}
.mx-full>.mx-expbar .mx-exp-pick select{background:rgba(255,255,255,.08);color:#fff;border-color:rgba(255,255,255,.2)}
.mx-full>.mx-expbar .mx-exp-pick select option{color:#0f172a;background:#fff}
.mx-full>.mx-expbar .mx-docname{color:#e2e8f0}
.mx-full>.mx-expbar .mx-btn.ghost{background:rgba(255,255,255,.08);color:#fff;border-color:rgba(255,255,255,.22)}
.mx-back{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#fff;border-radius:9px;padding:7px 12px;font-size:12.5px;font-weight:700;cursor:pointer}
.mx-back:hover{background:rgba(255,255,255,.14)}
.mx-full-body{flex:1;min-height:0;display:flex;position:relative}
.mx-full-main{flex:1;min-width:0;overflow:auto;padding:14px 18px 24px}
.mx-guide-b{flex:1;overflow:auto;padding:16px 18px 22px}
.mx-guide-b h4{margin:0 0 8px;font-size:15.5px;font-weight:800;line-height:1.35;color:${TEXT}}
.mx-guide-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px}
.mx-guide-chips span{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(148,163,184,.14);color:${GRAY}}
.mx-guide-chips .lv.beginner{background:#dcfce7;color:#15803d}
.mx-guide-chips .lv.intermediate{background:#fef3c7;color:#b45309}
.mx-guide-chips .lv.advanced{background:#fee2e2;color:#b91c1c}
.mx-guide-sec{margin-bottom:18px}
.mx-guide-t{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${OR};margin-bottom:8px}
.mx-guide-aim p{margin:0;font-size:13px;line-height:1.55;color:${TEXT};background:rgba(255,107,0,.06);border-left:3px solid ${OR};border-radius:0 10px 10px 0;padding:10px 12px}
.mx-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;position:relative}
.mx-steps li{display:flex;gap:10px;font-size:12.8px;line-height:1.5;color:${TEXT};padding:6px 0;position:relative}
.mx-steps li b{flex:none;width:22px;height:22px;border-radius:50%;background:${OR};color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center;position:relative;z-index:1}
.mx-steps li:not(:last-child)::before{content:'';position:absolute;left:10.5px;top:28px;bottom:-6px;width:1px;background:rgba(255,107,0,.35)}
.mx-theory{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
.mx-theory li{font-size:12.8px;line-height:1.55;color:${TEXT};background:rgba(148,163,184,.08);border:1px solid ${BORDER};border-radius:10px;padding:9px 11px}
.mx-drawer-back{position:absolute;inset:0;z-index:20;background:rgba(10,15,30,.35);backdrop-filter:blur(2px);animation:mxdF .15s ease-out}
.mx-drawer{position:absolute;top:0;right:0;bottom:0;z-index:21;width:min(560px,94vw);background:${CARD};border-left:1px solid ${BORDER};box-shadow:-18px 0 40px rgba(2,6,23,.22);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .25s cubic-bezier(.2,.8,.2,1);visibility:hidden}
.mx-drawer.open{transform:none;visibility:visible}
.mx-drawer-h{display:flex;align-items:center;gap:12px;padding:16px 18px;background:linear-gradient(100deg,#0b1224,#13203d 70%,#3a2412);color:#fff;flex:none}
.mx-drawer-h>div{flex:1;min-width:0}
.mx-drawer-h small{display:block;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#fdba74}
.mx-drawer-h b{display:block;font-size:15px;line-height:1.3;margin-top:2px}
.mx-drawer-ico{flex:none;width:34px;height:34px;border-radius:10px;background:#ff6b00;display:flex;align-items:center;justify-content:center}
.mx-drawer-h button{flex:none;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#fff;border-radius:9px;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer}
.mx-drawer-h button:hover{background:rgba(255,255,255,.16)}
.mx-btn.guide{background:#0f172a;color:#fff;border-color:#0f172a}
.mx-btn.guide:hover{background:#1e293b}
.mx-expbar-l{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mx-labname{font-size:16px;font-weight:900;color:${TEXT}}
.mx-exp-pick{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:${GRAY};font-weight:600;margin:0}
.mx-exp-pick select{border:1px solid ${BORDER};background:${CARD};color:${TEXT};border-radius:9px;padding:6px 10px;font-size:13px;font-weight:700;max-width:340px}
.mx-docname{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:${TEXT};background:rgba(148,163,184,.12);border-radius:999px;padding:4px 11px}
.mx-docname em{font-style:normal;font-size:10.5px;font-weight:800;color:#16a34a;margin-left:4px}
.mx-dirty{font-size:11.5px;font-weight:700;color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:999px;padding:3px 10px}

/* workspace */
.mx-ws{background:${CARD};border:1px solid ${BORDER};border-radius:16px;overflow:hidden}
.mx-ws-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid ${BORDER}}
.mx-tabs{display:flex;gap:4px;flex-wrap:wrap}
.mx-tab{border:1px solid transparent;background:transparent;color:${GRAY};font-weight:700;font-size:12.5px;padding:7px 16px;border-radius:9px;cursor:pointer}
.mx-tab:hover{color:${TEXT};background:rgba(148,163,184,.12)}
.mx-tab.on{background:${OR};color:#fff}
.mx-body{display:grid;grid-template-columns:220px minmax(0,1fr) 290px;min-height:620px}
.mx-panel{padding:12px;display:flex;flex-direction:column;gap:6px;overflow-y:auto;max-height:780px}
.mx-left{border-right:1px solid ${BORDER}}
.mx-right{border-left:1px solid ${BORDER}}
.mx-ph{font-size:13px;font-weight:800;color:${TEXT};padding:2px 2px 6px}
.mx-muted{font-size:12px;color:${GRAY};line-height:1.5;margin:4px 2px}
.mx-warn{font-size:12px;color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 9px;margin:4px 0}
.mx-grp{border:1px solid ${BORDER};border-radius:11px;overflow:hidden}
.mx-grp-h{width:100%;display:flex;align-items:center;gap:6px;border:0;background:rgba(148,163,184,.08);color:${TEXT};font-weight:700;font-size:12.5px;padding:8px 10px;cursor:pointer;text-align:left}
.mx-grp-h.big{padding:10px 10px}
.mx-grp-h .ic{width:24px;height:24px;border-radius:7px;background:rgba(255,122,26,.12);color:${OR};display:inline-flex;align-items:center;justify-content:center}
.mx-grp-h .end{margin-left:auto;color:${GRAY}}
.mx-grp-b{padding:8px;display:flex;flex-direction:column;gap:6px}
.mx-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.mx-tool{display:flex;flex-direction:column;align-items:center;gap:3px;border:1px solid transparent;background:transparent;color:${TEXT};font-size:10.5px;font-weight:600;padding:7px 2px;border-radius:8px;cursor:pointer}
.mx-tool:hover:not(:disabled){background:rgba(255,122,26,.08);color:${OR}}
.mx-tool.on{border-color:${OR};background:rgba(255,122,26,.1);color:${OR}}
.mx-tool:disabled{opacity:.35;cursor:not-allowed}
.mx-tool.danger:hover:not(:disabled){color:#dc2626;background:#fef2f2}
.mx-lib{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.mx-libi{display:flex;flex-direction:column;align-items:center;gap:2px;border:1px solid ${BORDER};background:${CARD};color:${TEXT};font-size:10.5px;font-weight:600;padding:6px 2px;border-radius:9px;cursor:pointer}
.mx-libi:hover{border-color:${OR};color:${OR}}
.mx-view-wrap{display:flex;flex-direction:column;min-width:0;background:#0d1524}
.mx-view{position:relative;flex:1;min-height:480px;overflow:hidden;touch-action:none}
.mx-view canvas{position:absolute;inset:0;display:block;cursor:grab}
.mx-view canvas:active{cursor:grabbing}
.mx-view.light{background:linear-gradient(180deg,#1e293b 0%,#0f172a 100%);display:flex;align-items:center;justify-content:center;padding:12px}
.mx-vbar{position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:2px;background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.25);border-radius:11px;padding:4px;backdrop-filter:blur(6px)}
.mx-vbar button{border:0;background:transparent;color:#cbd5e1;height:30px;min-width:30px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:12px;font-weight:700;padding:0 6px}
.mx-vbar button:hover{background:rgba(255,255,255,.1);color:#fff}
.mx-vbar button.on{color:${OR}}
.mx-vbar i{width:1px;height:18px;background:rgba(148,163,184,.3);margin:0 3px}
.mx-vhint{position:absolute;bottom:10px;right:12px;font-size:11px;color:#94a3b8;background:rgba(15,23,42,.6);border-radius:8px;padding:4px 9px;pointer-events:none}
.mx-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#94a3b8;text-align:center;padding:30px;pointer-events:none}
.mx-empty b{color:#e2e8f0;font-size:15px}
.mx-empty span{font-size:12.5px;max-width:340px}
.mx-row{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:${GRAY};margin:0;padding:3px 0}
.mx-row>span{display:flex;flex-direction:column}
.mx-row>span small{font-size:10.5px;color:${GRAY};opacity:.8}
.mx-row.elem{border-radius:8px;padding:5px 6px;cursor:pointer}
.mx-row.elem.on{background:rgba(255,122,26,.1)}
.mx-val{font-weight:700;color:${TEXT};font-size:12.5px;text-align:right}
.mx-val.strong{color:${OR};font-size:13.5px}
.mx-in{border:1px solid ${BORDER};background:${CARD};color:${TEXT};border-radius:8px;padding:6px 8px;font-size:12.5px;width:150px;min-width:0}
.mx-num{display:inline-flex;align-items:center;border:1px solid ${BORDER};border-radius:8px;background:${CARD};overflow:hidden;width:110px}
.mx-num input{border:0;outline:0;background:transparent;color:${TEXT};font-size:12.5px;font-weight:700;padding:6px 8px;width:100%;min-width:0;text-align:right}
.mx-num em{font-style:normal;font-size:11px;color:${GRAY};padding-right:8px}
.mx-num:focus-within,.mx-in:focus{border-color:${OR};outline:0}
.mx-props{display:flex;flex-direction:column;gap:2px}
.mx-props .mx-sub,.mx-gear .mx-sub,.mx-mates .mx-sub{margin:12px 0 4px}
.mx-xyz{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:4px 0}
.mx-xyz label{display:flex;flex-direction:column;gap:2px;margin:0}
.mx-xyz em{font-style:normal;font-size:10.5px;font-weight:800;color:${GRAY}}
.mx-xyz .mx-num{width:100%}
.mx-plist{display:flex;flex-direction:column;gap:3px}
.mx-pl{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:9px;cursor:pointer;border:1px solid transparent}
.mx-pl:hover{background:rgba(148,163,184,.1)}
.mx-pl.on{border-color:${OR};background:rgba(255,122,26,.08)}
.mx-pl.off{opacity:.5}
.mx-pl .sw{width:12px;height:12px;border-radius:4px;flex-shrink:0;border:1px solid rgba(15,23,42,.2)}
.mx-pl .nm{flex:1;min-width:0;font-size:12.5px;font-weight:700;color:${TEXT};display:flex;flex-direction:column;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.mx-pl .nm small{font-weight:500;color:${GRAY};font-size:10.5px}
.mx-pl .ms{font-size:11px;color:${GRAY}}
.mx-pl button{border:0;background:none;color:${GRAY};cursor:pointer;padding:3px;border-radius:6px}
.mx-total{display:flex;justify-content:space-between;font-size:12.5px;color:${GRAY};border-top:1px dashed ${BORDER};padding-top:8px;margin-top:6px}
.mx-total b{color:${TEXT}}
.mx-mate{display:flex;align-items:center;gap:6px;font-size:12px;color:${TEXT};padding:3px 0}
.mx-mate span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mx-mate button{border:1px solid ${BORDER};background:${CARD};color:${TEXT};font-size:11px;font-weight:700;border-radius:7px;padding:3px 8px;cursor:pointer}
.mx-mate button:hover{border-color:${OR};color:${OR}}
.mx-steps{border:1px solid ${BORDER};border-radius:12px;padding:10px 11px;margin-bottom:8px;background:linear-gradient(180deg,rgba(255,122,26,.06),transparent 60%)}
.mx-steps-h{display:flex;align-items:center;gap:6px;color:${OR}}
.mx-steps-h b{color:${TEXT};font-size:13px;font-weight:800}
.mx-steps-h em{margin-left:auto;font-style:normal;font-weight:800;font-size:12px;color:${OR}}
.mx-steps-bar{height:6px;border-radius:99px;background:rgba(148,163,184,.2);margin:8px 0 10px;overflow:hidden}
.mx-steps-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22c55e,#16a34a);transition:width .4s}
.mx-step-now{border:1px solid rgba(255,122,26,.45);background:rgba(255,122,26,.07);border-radius:10px;padding:9px 10px;margin-bottom:8px;display:flex;flex-direction:column;gap:4px}
.mx-step-now small{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:${OR}}
.mx-step-now b{font-size:13.5px;color:${TEXT}}
.mx-step-now p{margin:0;font-size:12px;line-height:1.45;color:${TEXT}}
.mx-step-now p.why{color:${GRAY};font-size:11.5px;display:flex;gap:5px;align-items:flex-start}.mx-step-now p.why svg{flex:none;margin-top:2px;color:#ca8a04}
.mx-step-now .mx-btn{align-self:flex-start;margin-top:4px}
.mx-step-done{display:flex;gap:7px;align-items:flex-start;font-size:12px;color:${TEXT};background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.4);border-radius:10px;padding:8px 10px;margin-bottom:8px}.mx-step-done svg{color:#16a34a;flex:none;margin-top:1px}
.mx-steps-list{list-style:none;margin:0 0 4px;padding:0;display:flex;flex-direction:column;gap:3px}
.mx-steps-list li{display:flex;align-items:flex-start;gap:8px;font-size:12px;color:${GRAY};line-height:1.35}
.mx-steps-list li i{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid ${BORDER};display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:10px;font-weight:800;color:${GRAY}}
.mx-steps-list li.ok{color:${TEXT}}.mx-steps-list li.ok i{background:#22c55e;border-color:#22c55e;color:#fff}
.mx-steps-list li.now{color:${TEXT};font-weight:700}.mx-steps-list li.now i{border-color:${OR};color:${OR}}
.glow{position:relative;border-color:${OR} !important;color:${OR} !important;animation:mxGlow 1.5s ease-in-out infinite}
@keyframes mxGlow{0%,100%{box-shadow:0 0 0 0 rgba(255,122,26,0)}50%{box-shadow:0 0 0 4px rgba(255,122,26,.35)}}
@media (prefers-reduced-motion:reduce){.glow{animation:none;box-shadow:0 0 0 3px rgba(255,122,26,.35)}}
.mx-chk{margin-top:auto;border-top:1px solid ${BORDER};padding-top:10px}
.mx-chk>div:not(.mx-sub):not(.mx-chk-acts){display:flex;align-items:flex-start;gap:8px;font-size:12px;color:${GRAY};padding:3px 0;line-height:1.4}
.mx-chk>div i{width:16px;height:16px;border-radius:5px;border:1.5px solid ${BORDER};flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;font-weight:900;color:#fff;margin-top:1px}
.mx-chk>div.ok{color:${TEXT}}
.mx-chk>div.ok i{background:#16a34a;border-color:#16a34a}
.mx-chk-acts{margin-top:6px}

/* sketch */
.mx-sk{flex:1;display:flex;flex-direction:column;background:#0b1730;min-height:560px}
.mx-sk-top{display:flex;align-items:center;gap:12px;padding:8px 12px;color:#cbd5e1;font-size:12px;border-bottom:1px solid rgba(148,163,184,.2);flex-wrap:wrap}
.mx-sk-top b{color:#fff;font-size:12.5px}
.mx-sk-zoom{margin-left:auto;display:flex;gap:4px}
.mx-sk-zoom button{width:26px;height:26px;border-radius:7px;border:1px solid rgba(148,163,184,.3);background:transparent;color:#fff;font-weight:800;cursor:pointer}
.mx-sk-pad{flex:1;position:relative;cursor:crosshair;touch-action:none;min-height:420px}
.mx-sk-pad svg{position:absolute;inset:0}
.mx-sk-grid line{stroke:rgba(96,165,250,.12);stroke-width:1}
.mx-sk-grid line.mj{stroke:rgba(96,165,250,.26)}
.mx-sk .ax-x{stroke:#ef4444;stroke-width:1.4}.mx-sk .ax-y{stroke:#22c55e;stroke-width:1.4}.mx-sk .ax-rev{stroke:${OR};stroke-width:2;stroke-dasharray:8 5}
.mx-sk .shape{fill:rgba(255,122,26,.16);stroke:#fdba74;stroke-width:2;fill-rule:evenodd}
.mx-sk .shape.sel{stroke:#fff;stroke-width:3}
.mx-sk .draft{fill:rgba(56,189,248,.12);stroke:#38bdf8;stroke-width:2;stroke-dasharray:6 4}
.mx-sk .pt{fill:#38bdf8}.mx-sk .pt0{fill:#fff;stroke:#38bdf8;stroke-width:2}
.mx-sk-dim{fill:#e2e8f0;font-size:11px;font-weight:700;paint-order:stroke;stroke:#0b1730;stroke-width:3px}
.mx-sk-dim.rev{fill:#fdba74}
.mx-sk .cursor circle{fill:#fff}.mx-sk .cursor text{fill:#94a3b8;font-size:10.5px}
.mx-sk-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 12px;background:#0f1d3a;border-top:1px solid rgba(148,163,184,.2);color:#cbd5e1;font-size:12.5px}
.mx-sk-bar .seg{display:flex;background:rgba(255,255,255,.06);border-radius:9px;padding:3px}
.mx-sk-bar .seg button{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:#cbd5e1;font-weight:700;font-size:12px;padding:6px 12px;border-radius:7px;cursor:pointer}
.mx-sk-bar .seg button.on{background:${OR};color:#fff}
.mx-sk-bar label{display:inline-flex;align-items:center;gap:8px;margin:0}
.mx-sk-count{display:inline-flex;align-items:center;gap:5px;margin-left:auto;color:#94a3b8}
.mx-sk-bar .mx-btn.ghost{background:transparent;color:#e2e8f0;border-color:rgba(148,163,184,.4)}

/* drawing / analysis / report */
.mx-blank{padding:50px 20px;text-align:center;color:${GRAY};font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px}
.mx-blank.dark{color:#94a3b8}
.mx-sheet{padding:16px;background:${BG}}
.mx-sheet-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mx-dv{position:relative;height:280px;background:#fff;border:1.5px solid #0f172a}
.mx-dv canvas{position:absolute;inset:0}
.mx-dv span{position:absolute;left:10px;bottom:6px;font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#0f172a}
.mx-title{display:grid;grid-template-columns:2fr 2fr 1.4fr 1.4fr 1.2fr 1fr;border:1.5px solid #0f172a;border-top:0;background:#fff;color:#0f172a}
.mx-title div{padding:6px 10px;border-left:1px solid #0f172a}
.mx-title div:first-child{border-left:0}
.mx-title small{display:block;font-size:9px;font-weight:800;letter-spacing:.08em;color:#475569}
.mx-title b{font-size:12px}
.mx-bom{margin-top:14px;background:${CARD};border:1px solid ${BORDER};border-radius:12px;padding:12px 14px}
.mx-an{padding:16px;display:flex;flex-direction:column;gap:14px;background:${BG}}
.mx-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.mx-kpis>div{background:${CARD};border:1px solid ${BORDER};border-radius:14px;padding:12px 16px}
.mx-kpis small{display:block;font-size:11.5px;color:${GRAY};font-weight:600}
.mx-kpis b{font-size:22px;font-weight:900;color:${TEXT}}
.mx-kpis b.sm{font-size:15px}
.mx-kpis em{font-style:normal;font-size:12px;color:${GRAY};font-weight:600}
.mx-an table,.mx-bom table,.mx-work table{width:100%;border-collapse:collapse;font-size:12.5px}
.mx-an th,.mx-bom th,.mx-work th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:${GRAY};font-weight:800;padding:8px 10px;border-bottom:1px solid ${BORDER};background:rgba(148,163,184,.06)}
.mx-an td,.mx-bom td,.mx-work td{padding:8px 10px;border-bottom:1px solid ${BORDER};color:${TEXT}}
.mx-work td small{display:block;color:${GRAY};font-size:11px;margin-top:2px;max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mx-work td.r{text-align:right;white-space:nowrap}
.mx-st{font-size:11px;font-weight:800;border-radius:999px;padding:3px 9px}
.mx-st.submitted{background:#f0fdf4;color:#15803d}.mx-st.draft{background:rgba(148,163,184,.16);color:${GRAY}}
.mx-rep-wrap{padding:16px;background:${BG}}
.mx-rep-acts{display:flex;justify-content:flex-end;margin-bottom:10px}
.mx-rep{background:#fff;color:#0f172a;border:1px solid ${BORDER};border-radius:12px;padding:26px 30px;max-width:900px;margin:0 auto;line-height:1.55;font-size:13.5px}
.mx-ws>.mx-rep{margin:16px auto}
.mx-rep h1{font-size:21px;margin:0 0 4px}
.mx-rep h2{font-size:14.5px;margin:18px 0 6px;color:#c2410c}
.mx-rep .meta{color:#64748b;font-size:12.5px;margin:0}
.mx-rep table{border-collapse:collapse;width:100%;font-size:12.5px}
.mx-rep td,.mx-rep th{border:1px solid #cbd5e1;padding:5px 8px;text-align:left}
.mx-rep th{background:#f1f5f9}

/* machine sim */
.mx-body.sim{grid-template-columns:240px minmax(0,1fr) 290px}
.mx-add{display:flex;align-items:center;gap:6px;border:1px dashed ${BORDER};background:transparent;color:${TEXT};font-size:12px;font-weight:700;padding:7px 9px;border-radius:9px;cursor:pointer;text-align:left}
.mx-add:hover:not(:disabled){border-color:${OR};color:${OR}}
.mx-add:disabled{opacity:.4;cursor:not-allowed}
.mx-radio{display:flex;align-items:center;gap:7px;font-size:12px;color:${TEXT};margin:0;cursor:pointer}
.mx-radio input{accent-color:${OR}}
.mx-belt-ic{width:14px;height:8px;border:2px solid currentColor;border-radius:6px}
.mx-brg-ic{width:13px;height:13px;border:3px double currentColor;border-radius:50%}
.mx-cpl-ic{width:14px;height:8px;background:currentColor;border-radius:2px;clip-path:polygon(0 0,40% 0,40% 30%,60% 30%,60% 0,100% 0,100% 100%,60% 100%,60% 70%,40% 70%,40% 100%,0 100%)}
.mx-load-ic{width:12px;height:12px;background:currentColor;clip-path:polygon(50% 0,100% 100%,0 100%)}
.mx-train{width:100%;height:100%;max-height:440px}
.mx-tag{fill:#0f172a;stroke:#334155}
.mx-tag-t{fill:#fff;font-size:10px;font-weight:800}
.mx-tag-s{fill:#fdba74;font-size:9.5px;font-weight:700}
.mx-motor-t{fill:#dbeafe;font-weight:800}
.mx-err{position:absolute;left:12px;right:12px;bottom:12px;background:rgba(127,29,29,.92);color:#fee2e2;border-radius:10px;padding:8px 12px;font-size:12.5px}
.mx-err.warn{background:rgba(146,64,14,.92);color:#fef3c7}
.mx-slow{position:absolute;top:10px;right:12px;font-size:10.5px;color:#94a3b8;background:rgba(15,23,42,.6);border-radius:7px;padding:3px 8px}
.mx-play{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#0f172a;border-top:1px solid rgba(148,163,184,.15)}
.mx-play button{width:32px;height:32px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:transparent;color:#e2e8f0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.mx-play button.pp{background:${OR};border-color:${OR};color:#fff}
.mx-play button:disabled{opacity:.4}
.mx-prog{flex:1;height:6px;border-radius:999px;background:rgba(148,163,184,.25);overflow:hidden}
.mx-prog i{display:block;height:100%;background:${OR};border-radius:999px}
.mx-play .t{font-size:12px;color:#cbd5e1;font-variant-numeric:tabular-nums;width:52px;text-align:right}
.mx-play select{background:#1e293b;color:#e2e8f0;border:1px solid rgba(148,163,184,.3);border-radius:7px;padding:4px 6px;font-size:12px}
.mx-deck{background:linear-gradient(180deg,#0e1628,#0b1220);border-top:1px solid rgba(148,163,184,.14);padding:12px 14px 14px;display:flex;flex-direction:column;gap:12px}
.mx-transport{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.mx-transport .go{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 16px;border-radius:9px;border:0;background:${OR};color:#fff;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(255,107,0,.35)}
.mx-transport .go:hover{background:#ea580c}
.mx-transport .go:disabled{opacity:.45;box-shadow:none;cursor:not-allowed}
.mx-transport .sq{width:34px;height:34px;border-radius:9px;border:1px solid rgba(148,163,184,.28);background:rgba(255,255,255,.04);color:#e2e8f0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.mx-transport .sq:hover{background:rgba(255,255,255,.1)}
.mx-status{display:inline-flex;align-items:center;gap:7px;height:26px;padding:0 11px;border-radius:999px;font-size:11.5px;font-weight:800;letter-spacing:.02em;background:rgba(148,163,184,.12);color:#cbd5e1;white-space:nowrap}
.mx-status i{width:7px;height:7px;border-radius:50%;background:currentColor}
.mx-status.run{background:rgba(56,189,248,.12);color:#38bdf8}.mx-status.run i{animation:mxPulse 1s infinite}
.mx-status.ok{background:rgba(34,197,94,.13);color:#4ade80}
.mx-status.pause{background:rgba(250,204,21,.12);color:#facc15}
.mx-status.bad,.mx-status.err{background:rgba(239,68,68,.14);color:#f87171}
@keyframes mxPulse{50%{opacity:.25}}
.mx-track{flex:1;min-width:160px;display:flex;flex-direction:column;gap:3px;padding-top:12px}
.mx-track .bar{height:6px;border-radius:999px;background:rgba(148,163,184,.18);overflow:hidden}
.mx-track .bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#ff6b00,#fbbf24);transition:width .1s linear}
.mx-track .ticks{display:flex;justify-content:space-between;font-size:9.5px;color:#64748b;font-variant-numeric:tabular-nums}
.mx-clock{font-size:12px;color:#94a3b8;font-variant-numeric:tabular-nums;white-space:nowrap}
.mx-clock b{color:#fff;font-size:14px}
.mx-seg{display:inline-flex;background:rgba(255,255,255,.05);border:1px solid rgba(148,163,184,.22);border-radius:9px;padding:2px}
.mx-seg button{border:0;background:transparent;color:#94a3b8;font-size:11.5px;font-weight:700;padding:5px 8px;border-radius:7px;cursor:pointer;font-variant-numeric:tabular-nums}
.mx-seg button:hover{color:#e2e8f0}
.mx-seg button.on{background:#334155;color:#fff}
.mx-tele{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.7fr);gap:10px}
.mx-tile{position:relative;background:linear-gradient(180deg,rgba(30,41,59,.85),rgba(17,24,39,.85));border:1px solid rgba(148,163,184,.14);border-radius:12px;padding:11px 13px 10px;overflow:hidden;min-width:0}
.mx-tile::before{content:'';position:absolute;left:0;right:0;top:0;height:2px;background:var(--c);opacity:.85}
.mx-tile .hd{display:flex;align-items:center;justify-content:space-between;gap:6px}
.mx-tile .hd span{font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mx-tile .hd em{display:flex;color:var(--c);font-style:normal}
.mx-tile .val{display:flex;align-items:baseline;gap:5px;margin:6px 0 8px}
.mx-tile .val b{font-size:24px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:-.01em;line-height:1}
.mx-tile .val small{font-size:12px;font-weight:700;color:#64748b}
.mx-tile .meter{height:4px;border-radius:999px;background:rgba(148,163,184,.16);overflow:hidden}
.mx-tile .meter i{display:block;height:100%;border-radius:999px;background:var(--c);transition:width .15s}
.mx-tile .sub{margin-top:6px;font-size:11px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.mx-tile.over .meter i{background:#ef4444}
.mx-tile.over .sub{color:#f87171;font-weight:700}
.mx-tile.trend{padding-bottom:6px}
.mx-tile.trend .lg{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;color:#94a3b8}
.mx-tile.trend .lg i{width:12px;height:2px;background:var(--c);border-radius:2px}
.mx-tile.trend .lg i.dash{background:repeating-linear-gradient(90deg,#64748b 0 3px,transparent 3px 5px);margin-left:4px}
.mx-trend-svg{width:100%;height:78px;display:block;margin-top:4px}
.mx-trend-svg .gl{stroke:rgba(148,163,184,.14);stroke-width:1;vector-effect:non-scaling-stroke}
.mx-trend-svg .tk{fill:#64748b;font-size:8.5px}
.mx-trend-svg .tg{stroke:#64748b;stroke-dasharray:4 3;stroke-width:1;vector-effect:non-scaling-stroke}
.mx-tile.trend .empty{height:78px;margin-top:4px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:11.5px;color:#64748b;border:1px dashed rgba(148,163,184,.2);border-radius:8px}
@media(max-width:1280px){.mx-tele{grid-template-columns:repeat(2,minmax(0,1fr))}.mx-tile.trend{grid-column:1/-1}}
.mx-kpis.dark{grid-template-columns:repeat(4,1fr) 1.6fr;gap:8px;padding:10px 12px 12px;background:#0f172a}
.mx-kpis.dark>div{background:#162036;border-color:rgba(148,163,184,.18);display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:10px;align-items:center;padding:10px 12px}
.mx-kpis.dark .ic{grid-row:1/3;width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center}
.mx-kpis.dark small{color:#94a3b8}
.mx-kpis.dark b{color:#fff;font-size:19px;font-variant-numeric:tabular-nums}
.mx-kpis.dark .spark{display:block;padding:4px 8px}
.mx-kpis.dark .spark .mx-chart{background:transparent;border:0;padding:0}
.mx-kpis.dark .spark .mx-chart-h b{font-size:11px;color:#94a3b8}
.mx-kpis.dark .spark svg{height:58px}
.mx-res{display:flex;flex-direction:column;border:1px solid ${BORDER};border-radius:11px;overflow:hidden}
.mx-res div{display:flex;justify-content:space-between;font-size:12.5px;padding:7px 10px;border-top:1px solid ${BORDER};color:${GRAY}}
.mx-res div:first-child{border-top:0}
.mx-res b{color:${TEXT}}
.mx-res b.bad{color:#dc2626}
.mx-chart{background:${CARD};border:1px solid ${BORDER};border-radius:12px;padding:10px 12px}
.mx-chart-h{display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;color:${TEXT}}
.mx-chart-h span{font-weight:800;font-variant-numeric:tabular-nums}
.mx-chart svg{width:100%;height:130px;display:block}
.mx-chart .gl{stroke:rgba(148,163,184,.25);stroke-width:1}
.mx-chart .tk{fill:#94a3b8;font-size:9px}
.mx-charts2{display:grid;grid-template-columns:1fr 1fr;gap:12px}

/* modal */
.mx-modal{position:fixed;inset:0;z-index:2000;backdrop-filter:blur(3px);background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:20px}
.mx-modal-b{background:${CARD};color:${TEXT};border-radius:16px;padding:20px 22px;width:100%;max-width:420px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5)}
.mx-modal-b h3{margin:0 0 12px;font-size:16px}
.mx-modal-b label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:${GRAY};margin-bottom:16px}
.mx-modal-b input{border:1px solid ${BORDER};background:${CARD};color:${TEXT};border-radius:9px;padding:9px 11px;font-size:13.5px}
.mx-modal-b .mx-acts{justify-content:flex-end}

@media (max-width:1300px){
  .mx-mods{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mx-body,.mx-body.sim{grid-template-columns:200px minmax(0,1fr)}
  .mx-right{grid-column:1/-1;border-left:0;border-top:1px solid ${BORDER};max-height:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
  .mx-kpis.dark{grid-template-columns:repeat(2,1fr)}
  .mx-kpis.dark .spark{grid-column:1/-1}
}
@media (max-width:860px){
  .mx-page{padding:14px}
  .mx-row2,.mx-charts2,.mx-sheet-grid{grid-template-columns:1fr}
  .mx-mods{grid-template-columns:1fr}
  .mx-body,.mx-body.sim{grid-template-columns:1fr}
  .mx-left{border-right:0;border-bottom:1px solid ${BORDER};max-height:none}
  .mx-kpis{grid-template-columns:repeat(2,1fr)}
  .mx-title{grid-template-columns:1fr 1fr}
  .mx-soonbox{flex-direction:column}
}
`
export default function MechStyles() { return <style>{css + MX_DIALOG_CSS + PROC_CSS}</style> }
