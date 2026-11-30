import AnswerCard, { AnswerCardStyles } from './AnswerCard';
import React, { useEffect, useState } from 'react';
import {
  Table, Badge, Modal, Spinner, Alert, Form, Button
} from 'react-bootstrap';
import {
  FaEye, FaCheckCircle, FaTimesCircle, FaClock,
  FaVideo, FaFilter, FaSearch, FaChartLine,
  FaUserGraduate, FaExternalLinkAlt,
  FaCheckDouble, FaGraduationCap,
  FaTrophy, FaUsers, FaAward, FaCalendarAlt,
  FaUser, FaEnvelope, FaBookOpen, FaPercent,
  FaPlay, FaStop, FaRedoAlt, FaFilePdf, FaEdit,
  FaSpinner, FaExclamationTriangle, FaChevronLeft, FaChevronRight,
  FaFileAlt, FaListUl, FaHourglassHalf, FaDownload
} from 'react-icons/fa';
import { PageHeader, StatCards, SearchInput, AdminSelect, EmptyState, initialsOf } from '@/components/admin-ui';
import { useAuthContext } from '@/context/useAuthContext';
import useTenant from '@/utils/tenant';
import eklavLogo from '@/assets/images/logo_black.png';
import brainovisionLogo from '@/assets/images/partners/brainovision-logo.png';
import axios from 'axios';

// Round names for the results report
const REPORT_ROUND_LABEL: Record<string, string> = { mcq: 'Aptitude', coding: 'Coding', tr: 'Technical', hr: 'HR', english: 'English' };
const REPORT_ROUND_ORDER = ['mcq', 'coding', 'tr', 'hr', 'english'];
const absUrl = (u: string) => { try { return new URL(u, window.location.origin).href } catch { return u } };
// Result filter value: eligible students who never opened the exam
const NOT_ATTEMPTED = 'not_attempted';
type AbsentStudent = { id: string; name: string; email: string; branch?: string | null; joiningYear?: string | null };

interface Result {
  _id: string;
  student: {
    id: string;
    name: string;
    email: string;
    profilePicture?: string;
  };
  exam: {
    id: string;
    title: string;
  };
  status: string;
  resultStatus: string;
  approvalStatus: string;
  totalScore: number;
  finalPercentage: number;
  completedRounds: string[];
  roundResults: any[];
  mcqResult: any;
  trResult: any;
  hrResult: any;
  codingResult: any;
  recordings: any;
  createdAt: string;
  updatedAt: string;
}

interface LiveStudent {
  studentId: string;
  name: string;
  email: string;
  status: string;
  joinedAt: string;
  lastSeenAt?: string;
}

const escapeHtml = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const AdminResults: React.FC<{ defaultExamId?: string; hideHeader?: boolean; hideExamSelector?: boolean; filterRoundType?: string }> = ({ defaultExamId, hideHeader, hideExamSelector, filterRoundType }) => {
  const { user } = useAuthContext();
  const token = user?.token;
  const baseURL = import.meta.env.VITE_API_BASE_URL;
  const tenant = useTenant();

  // ── Printable reports (opened in a new tab: Print / Save as PDF) ──
  // Brand header: the institute's own logo when it has one (white-label), else Eklav — plus "Powered by Brainovision"
  // Same top banner as the Student Performance Report: logo + tagline on the left, the slanted
  // orange→purple band with the report title and "Generated on" on the right
  const reportBrandHtml = (title: string, subtitle: string) => {
    const tenantName = tenant?.name?.trim() || 'Eklav';
    const isEklav = tenantName.toLowerCase() === 'eklav';
    const ownLogo = !isEklav && tenant?.logo ? tenant.logo : '';
    const brand = ownLogo
      ? `<img src="${escapeHtml(absUrl(ownLogo))}" alt="${escapeHtml(tenantName)}" />`
      : isEklav
        ? `<img src="${escapeHtml(absUrl(eklavLogo))}" alt="EKLAV" />`
        : `<strong class="rb-name">${escapeHtml(tenantName)}</strong>`;
    const generatedOn = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
    // Document + calendar icons (inline, so they print without any icon font)
    const docIcon = '<svg class="rb-title-icon" viewBox="0 0 384 512" aria-hidden="true"><path fill="currentColor" d="M224 136V0H24C10.7 0 0 10.7 0 24v464c0 13.3 10.7 24 24 24h336c13.3 0 24-10.7 24-24V160H248c-13.2 0-24-10.8-24-24zm64 236c0 6.6-5.4 12-12 12H108c-6.6 0-12-5.4-12-12v-8c0-6.6 5.4-12 12-12h168c6.6 0 12 5.4 12 12v8zm0-64c0 6.6-5.4 12-12 12H108c-6.6 0-12-5.4-12-12v-8c0-6.6 5.4-12 12-12h168c6.6 0 12 5.4 12 12v8zm0-72v8c0 6.6-5.4 12-12 12H108c-6.6 0-12-5.4-12-12v-8c0-6.6 5.4-12 12-12h168c6.6 0 12 5.4 12 12zm96-114.1v6.1H256V0h6.1c6.4 0 12.5 2.5 17 7l97.9 98c4.5 4.5 7 10.6 7 16.9z"/></svg>';
    const calIcon = '<svg viewBox="0 0 448 512" aria-hidden="true"><path fill="currentColor" d="M12 192h424c6.6 0 12 5.4 12 12v260c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V204c0-6.6 5.4-12 12-12zm436-44v-36c0-26.5-21.5-48-48-48h-48V12c0-6.6-5.4-12-12-12h-40c-6.6 0-12 5.4-12 12v52H160V12c0-6.6-5.4-12-12-12h-40c-6.6 0-12 5.4-12 12v52H48C21.5 64 0 85.5 0 112v36c0 6.6 5.4 12 12 12h424c6.6 0 12-5.4 12-12z"/></svg>';
    // subtitle "Exam · Student" → bold exam name, student name under it
    const [subMain, ...subRest] = subtitle.split(' · ');
    return `<header class="rb">
      <div class="rb-left">
        <div class="rb-brand">
          ${brand}
          ${isEklav ? '<span>AI-Powered Learning &amp; Placement Platform</span>' : ''}
        </div>
        <div class="rb-divider"></div>
        <div class="rb-exam">
          <small>Exam</small>
          <strong>${escapeHtml(subMain)}</strong>
          ${subRest.length ? `<span>${escapeHtml(subRest.join(' · '))}</span>` : ''}
        </div>
      </div>
      <div class="rb-title">
        ${docIcon}
        <div>
          <h1>${escapeHtml(title)}</h1>
          <p>${calIcon} Generated on: ${escapeHtml(generatedOn)}</p>
        </div>
      </div>
    </header>`;
  };
  const REPORT_BASE_CSS = `
    * { box-sizing: border-box; }
    html { background: #e5e7eb; }
    body { margin: 0; padding: 24px 0; font-family: 'Segoe UI', system-ui, -apple-system, Roboto, Arial, sans-serif; color: #1f2328; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sheet { max-width: 1100px; margin: 0 auto; background: #fff; box-shadow: 0 4px 24px rgba(17,24,39,.12); overflow: hidden; }
    .rp-main { padding: 22px 22px 18px; }
    /* Top banner (as in the Student Performance Report) */
    .rb { display: flex; align-items: stretch; justify-content: space-between; background: #fff; border-bottom: 1px solid #eef0f3; }
    .rb-left { display: flex; align-items: stretch; min-width: 0; }
    .rb-brand { display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 16px 22px; flex-shrink: 0; }
    /* Exam name in the banner: logo | divider | EXAM / Infosys Exam 1 */
    .rb-divider { width: 1px; margin: 18px 0; background: linear-gradient(180deg, transparent, #d1d5db 20%, #d1d5db 80%, transparent); flex-shrink: 0; }
    .rb-exam { display: flex; flex-direction: column; justify-content: center; gap: 2px; min-width: 0; padding: 12px 24px; }
    .rb-exam small { color: #f97316; font-size: 10.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
    .rb-exam strong { overflow: hidden; color: #111827; font-size: 19px; font-weight: 800; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
    .rb-exam span { color: #6b7280; font-size: 12.5px; font-weight: 600; }
    .rb-brand img { height: 38px; width: auto; align-self: flex-start; }
    .rb-brand span { color: #1f2328; font-size: 11px; font-weight: 600; }
    .rb-name { font-size: 24px; font-weight: 800; color: #f97316; }
    .rb-title { display: flex; align-items: center; gap: 14px; padding: 16px 26px 16px 78px; background: linear-gradient(100deg, #ff9a3c 0%, #f97316 40%, #c2410c 72%, #6d28d9 100%); clip-path: polygon(52px 0, 100% 0, 100% 100%, 0 100%); color: #fff; }
    .rb-title-icon { width: 30px; height: 40px; opacity: .95; flex-shrink: 0; }
    .rb-title h1 { margin: 0; font-size: 23px; font-weight: 800; letter-spacing: .2px; color: #fff; }
    .rb-title p { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-size: 11px; opacity: .95; }
    .rb-title p svg { width: 11px; height: 11px; }
    /* Sticky top bar: report name on the left, Print / Save as PDF on the right — lined up with the sheet */
    .toolbar { position: sticky; top: 0; z-index: 10; margin: -24px 0 20px; padding: 10px 20px; background: rgba(255,255,255,.96); border-bottom: 1px solid #e5e7eb; box-shadow: 0 2px 10px rgba(17,24,39,.06); backdrop-filter: blur(6px); }
    .toolbar-in { max-width: 1100px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .toolbar-title { display: flex; align-items: center; gap: 10px; min-width: 0; color: #111827; font-size: 14px; font-weight: 700; }
    .toolbar-title i { width: 8px; height: 8px; flex-shrink: 0; border-radius: 50%; background: #f97316; }
    .toolbar-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .toolbar button { display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; height: 38px; padding: 0 18px; border: 0; border-radius: 9px; background: linear-gradient(135deg, #ff9a3c, #f97316); color: #fff; font-size: 13.5px; font-weight: 700; cursor: pointer; box-shadow: 0 4px 12px rgba(249,115,22,.28); }
    .toolbar button:hover { background: linear-gradient(135deg, #f97316, #ea580c); }
    .toolbar button svg { width: 15px; height: 15px; }
    .rb-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 10px 22px 0; padding: 10px 0 14px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 10.5px; }
    .rb-foot-partner { display: flex; align-items: center; gap: 6px; }
    .rb-foot-partner img { height: 22px; width: auto; }
    @media print { html { background: #fff; } body { padding: 0; } .sheet { box-shadow: none; max-width: none; } .toolbar { display: none; } @page { margin: 10mm; } }
  `;
  // Opens the report in a new tab (so the logos load from this site) and offers Print / Save as PDF.
  // headerHtml is the banner (reportBrandHtml); bodyHtml is the report content below it.
  const openPrintableReport = (title: string, headerHtml: string, bodyHtml: string, extraCss = '') => {
    const win = window.open('', '_blank');
    if (!win) { setError('Allow pop-ups for this site to open the report.'); return; }
    win.document.open();
    win.document.write(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${escapeHtml(title)}</title>
      <style>${REPORT_BASE_CSS}${extraCss}</style></head><body>
      <div class="toolbar"><div class="toolbar-in">
        <div class="toolbar-title"><i></i><span>${escapeHtml(title)}</span></div>
        <button onclick="window.print()"><svg viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M448 192V77.25c0-8.49-3.37-16.62-9.37-22.63L393.37 9.37c-6-6-14.14-9.37-22.63-9.37H96C78.33 0 64 14.33 64 32v160c-35.35 0-64 28.65-64 64v112c0 8.84 7.16 16 16 16h48v96c0 17.67 14.33 32 32 32h320c17.67 0 32-14.33 32-32v-96h48c8.84 0 16-7.16 16-16V256c0-35.35-28.65-64-64-64zm-64 256H128v-96h256v96zm0-224H128V64h192v48c0 8.84 7.16 16 16 16h48v96zm48 72c-13.25 0-24-10.75-24-24 0-13.26 10.75-24 24-24s24 10.74 24 24c0 13.25-10.75 24-24 24z"/></svg>Print / Save as PDF</button>
      </div></div>
      <div class="sheet">
        ${headerHtml}
        <main class="rp-main">${bodyHtml}</main>
        <footer class="rb-foot">
          <span>${escapeHtml(tenant?.name?.trim() || 'Eklav')} · Final Assessment</span>
          <span class="rb-foot-partner">Powered by <img src="${escapeHtml(absUrl(brainovisionLogo))}" alt="Brainovision" /></span>
        </footer>
      </div>
      </body></html>`);
    win.document.close();
  };

  // Results report for the whole exam: every student, each part's score, overall result
  const [exportingReport, setExportingReport] = useState(false);
  const exportReport = async () => {
    if (!token || exportingReport) return;
    setExportingReport(true);
    try {
      const onlyAbsent = filters.status === NOT_ATTEMPTED;
      const [response, absentRes, examRes] = await Promise.all([
        onlyAbsent ? Promise.resolve({ data: { data: [] } }) : axios.get(`${baseURL}/api/assessment/admin/results`, {
          params: { page: 1, limit: 1000, examId: selectedExamId || undefined, roundType: filters.roundType || undefined, status: filters.status || undefined, search: filters.search || undefined },
          headers: { Authorization: `Bearer ${token}` },
        }),
        // Who didn't attend: only for the whole exam (not when narrowed to passed / failed)
        selectedExamId && (!filters.status || onlyAbsent) ? fetchAbsent(selectedExamId) : Promise.resolve(null),
        // The exam's parts in order — so every part gets a column even before anyone is scored
        selectedExamId
          ? axios.get(`${baseURL}/api/assessment/admin/exam/${selectedExamId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null)
          : Promise.resolve(null),
      ]);
      const rows: any[] = (Array.isArray(response.data?.data) ? response.data.data : [])
        .filter((r: any) => !selectedExamId || r.exam?.id === selectedExamId);
      const q = filters.search.trim().toLowerCase();
      const absentRows = (absentRes?.data || []).filter(s => !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q));
      const absentWord = absentRes?.examEnded ? 'Absent' : 'Not started';
      const examTitle = rows[0]?.exam?.title || exams.find(e => e.id === selectedExamId)?.title || 'All exams';

      // Parts in the exam's own order (Part A, Part B…); falls back to whatever appears in the results
      const examRounds: any[] = (examRes as any)?.data?.exam?.rounds || [];
      const configured: string[] = examRounds.filter((r: any) => r.enabled !== false).map((r: any) => r.roundType);
      const present = new Set<string>(configured);
      rows.forEach(r => (r.roundResults || []).forEach((rr: any) => present.add(rr.roundType)));
      const allRounds = [...configured, ...REPORT_ROUND_ORDER.filter(t => present.has(t) && !configured.includes(t))];
      const rounds = allRounds.filter(t => !filterRoundType || t === filterRoundType);
      const passMark = (t: string) => examRounds.find((r: any) => r.roundType === t)?.passPercentage ?? 40;
      const partName = (t: string) => {
        const i = allRounds.indexOf(t);
        return allRounds.length > 1 ? `Part ${'ABCDE'[i]} · ${REPORT_ROUND_LABEL[t] || t}` : (REPORT_ROUND_LABEL[t] || t);
      };

      const examClosed = !!absentRes?.examEnded;

      // Each attempted student's outcome — same rule as the Result column in the table
      const scoreOf = (r: any) => {
        const scored = rounds.map(t => (r.roundResults || []).find((x: any) => x.roundType === t)).filter(Boolean);
        const got = scored.reduce((s: number, x: any) => s + (Number(x.score) || 0), 0);
        const outOf = scored.reduce((s: number, x: any) => s + (Number(x.total) || 0), 0);
        const allScored = scored.length === rounds.length && rounds.length > 0;
        const outcome = r.inProgress ? 'progress' : !allScored ? 'pending' : scored.every((x: any) => x.passed) ? 'pass' : 'fail';
        return { scored, got, outOf, allScored, outcome };
      };
      const outcomes = rows.map(r => scoreOf(r).outcome);
      const absentCount = (absentRes?.data || []).length;
      const eligible = rows.length + absentCount;
      const submittedCount = rows.filter(r => !r.inProgress).length;
      const inProgressCount = rows.length - submittedCount;
      const nPass = outcomes.filter(o => o === 'pass').length;
      const nFail = outcomes.filter(o => o === 'fail').length;
      const nPending = outcomes.filter(o => o === 'pending' || o === 'progress').length;
      const nAbsent = absentRes ? absentCount : 0;
      const scoredStudents = rows.map(scoreOf).filter(s => s.outOf > 0);
      const avg = scoredStudents.length ? scoredStudents.reduce((s, x) => s + (x.got / x.outOf) * 100, 0) / scoredStudents.length : null;
      const pctOf = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

      // ── KPI cards: attendance · submitted · results · average score ──
      const ico = {
        users: '<svg viewBox="0 0 640 512"><path fill="currentColor" d="M96 224c35.3 0 64-28.7 64-64s-28.7-64-64-64-64 28.7-64 64 28.7 64 64 64zm448 0c35.3 0 64-28.7 64-64s-28.7-64-64-64-64 28.7-64 64 28.7 64 64 64zm32 32h-64c-17.6 0-33.5 7.1-45.1 18.6 40.3 22.1 68.9 62 75.1 109.4h66c17.7 0 32-14.3 32-32v-32c0-35.3-28.7-64-64-64zm-256 0c61.9 0 112-50.1 112-112S381.9 32 320 32 208 82.1 208 144s50.1 112 112 112zm76.8 32h-8.3c-20.8 10-43.9 16-68.5 16s-47.6-6-68.5-16h-8.3C179.6 288 128 339.6 128 403.2V432c0 26.5 21.5 48 48 48h288c26.5 0 48-21.5 48-48v-28.8c0-63.6-51.6-115.2-115.2-115.2zm-223.7-13.4C161.5 263.1 145.6 256 128 256H64c-35.3 0-64 28.7-64 64v32c0 17.7 14.3 32 32 32h65.9c6.3-47.4 34.9-87.3 75.2-109.4z"/></svg>',
        send: '<svg viewBox="0 0 512 512"><path fill="currentColor" d="M476 3.2L12.5 270.6c-18.1 10.4-15.8 35.6 2.2 43.2L121 358.4l287.3-253.2c5.5-4.9 13.3 2.6 8.6 8.3L176 407v80.5c0 23.6 28.5 32.9 42.5 15.8L282 426l124.6 52.2c14.2 6 30.4-2.9 33-18.2l72-432C515 7.8 493.3-6.8 476 3.2z"/></svg>',
        trophy: '<svg viewBox="0 0 576 512"><path fill="currentColor" d="M552 64H448V24c0-13.3-10.7-24-24-24H152c-13.3 0-24 10.7-24 24v40H24C10.7 64 0 74.7 0 88v56c0 35.7 22.5 72.4 61.9 100.7 31.5 22.7 69.8 37.1 110 41.7C203.3 338.5 240 360 240 360v72h-48c-35.3 0-64 20.7-64 56v12c0 6.6 5.4 12 12 12h296c6.6 0 12-5.4 12-12v-12c0-35.3-28.7-56-64-56h-48v-72s36.7-21.5 68.1-73.6c40.3-4.6 78.6-19 110-41.7 39.3-28.3 61.9-65 61.9-100.7V88c0-13.3-10.7-24-24-24zM99.3 192.8C74.9 175.2 64 155.6 64 144v-16h64.2c1 32.6 5.8 61.2 12.8 86.2-15.1-5.2-29.2-12.4-41.7-21.4zM512 144c0 16.1-17.7 36.1-35.3 48.8-12.5 9-26.7 16.2-41.8 21.4 7-25 11.8-53.6 12.8-86.2H512v16z"/></svg>',
        chart: '<svg viewBox="0 0 512 512"><path fill="currentColor" d="M496 384H64V80c0-8.84-7.16-16-16-16H16C7.16 64 0 71.16 0 80v336c0 17.67 14.33 32 32 32h464c8.84 0 16-7.16 16-16v-32c0-8.84-7.16-16-16-16zM464 96H345.94c-21.38 0-32.09 25.85-16.97 40.97l32.4 32.4L288 242.75l-73.37-73.37c-12.5-12.5-32.76-12.5-45.25 0l-68.69 68.69c-6.25 6.25-6.25 16.38 0 22.63l22.62 22.62c6.25 6.25 16.38 6.25 22.63 0L192 237.25l73.37 73.37c12.5 12.5 32.76 12.5 45.25 0l96-96 32.4 32.4c15.12 15.12 40.97 4.41 40.97-16.97V112c.01-8.84-7.15-16-15.99-16z"/></svg>',
      };
      const bar = (pct: number, tone: string) => `<div class="kpi-bar"><i class="${tone}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
      const seg = (n: number, total: number, cls: string) => n > 0 && total > 0 ? `<i class="${cls}" style="width:${(n / total) * 100}%"></i>` : '';
      const outcomeTotal = nPass + nFail + nPending + nAbsent;
      const summary = `
        ${absentRes ? `<div class="kpi blue">
          <div class="kpi-ic">${ico.users}</div>
          <div class="kpi-main">
            <span class="kpi-label">Attendance</span>
            <div class="kpi-num">${rows.length}<small> / ${eligible} attended</small></div>
            ${bar(pctOf(rows.length, eligible), 'blue')}
            <span class="kpi-sub">${pctOf(rows.length, eligible)}% attended · <b>${absentCount}</b> ${escapeHtml(absentWord.toLowerCase())}</span>
          </div>
        </div>` : ''}
        <div class="kpi orange">
          <div class="kpi-ic">${ico.send}</div>
          <div class="kpi-main">
            <span class="kpi-label">Submitted</span>
            <div class="kpi-num">${submittedCount}<small> of ${rows.length} attempted</small></div>
            ${bar(pctOf(submittedCount, rows.length), 'orange')}
            <span class="kpi-sub">${inProgressCount ? `<b>${inProgressCount}</b> still in progress` : 'No one in progress'}</span>
          </div>
        </div>
        <div class="kpi green">
          <div class="kpi-ic">${ico.trophy}</div>
          <div class="kpi-main">
            <span class="kpi-label">Results</span>
            <div class="kpi-num">${nPass}<small> passed</small></div>
            <div class="kpi-bar seg">${seg(nPass, outcomeTotal, 'green')}${seg(nFail, outcomeTotal, 'red')}${seg(nPending, outcomeTotal, 'amber')}${seg(nAbsent, outcomeTotal, 'grey')}</div>
            <span class="kpi-sub kpi-legend"><span><em class="green"></em>${nPass} pass</span><span><em class="red"></em>${nFail} fail</span><span><em class="amber"></em>${nPending} pending</span>${absentRes ? `<span><em class="grey"></em>${nAbsent} absent</span>` : ''}</span>
          </div>
        </div>
        <div class="kpi purple">
          <div class="kpi-ic">${ico.chart}</div>
          <div class="kpi-main">
            <span class="kpi-label">Average score</span>
            <div class="kpi-num">${avg == null ? '—' : `${avg.toFixed(1)}%`}</div>
            ${bar(avg ?? 0, 'purple')}
            <span class="kpi-sub">${scoredStudents.length ? `across <b>${scoredStudents.length}</b> scored student${scoredStudents.length === 1 ? '' : 's'}` : 'No scores yet'}</span>
          </div>
        </div>`;

      // ── One table, step by step: Student → Part A → Part B → … → Total score → Result ──
      // A part's cell for a student who opened the exam
      const partCell = (r: any, t: string) => {
        const rr = (r.roundResults || []).find((x: any) => x.roundType === t);
        if (rr) {
          const pct = Number(rr.percentage || 0);
          const pass = rr.passed ?? pct >= passMark(t);
          return `<td class="c step-cell ${pass ? 'is-pass' : 'is-fail'}">
            <b>${escapeHtml(rr.score ?? 0)}/${escapeHtml(rr.total ?? 0)}</b>
            <small>${pct.toFixed(0)}% · ${pass ? 'Pass' : 'Fail'}${rr.gradedBy === 'admin' ? ' · by admin' : ''}</small>
          </td>`;
        }
        const submittedPart = (r.completedRounds || []).includes(t);
        return submittedPart
          ? `<td class="c step-cell"><span class="pill amber">Not scored</span></td>`
          : `<td class="c step-cell"><span class="pill grey">${r.inProgress ? 'In progress' : 'Not submitted'}</span></td>`;
      };
      const attemptedRow = (r: any, n: number) => {
        const scored = rounds.map(t => (r.roundResults || []).find((x: any) => x.roundType === t)).filter(Boolean);
        const got = scored.reduce((s: number, x: any) => s + (Number(x.score) || 0), 0);
        const outOf = scored.reduce((s: number, x: any) => s + (Number(x.total) || 0), 0);
        const pct = outOf > 0 ? (got / outOf) * 100 : 0;
        const allScored = scored.length === rounds.length && rounds.length > 0;
        const passedAll = allScored && scored.every((x: any) => x.passed);
        const scoreCell = scored.length
          ? `<td class="c step-cell total"><b>${got}/${outOf}</b><small>${pct.toFixed(1)}%</small></td>`
          : `<td class="c step-cell total muted">—</td>`;
        const result = r.inProgress ? '<span class="pill grey">In progress</span>'
          : !allScored ? '<span class="pill amber">Pending</span>'
          : passedAll ? '<span class="pill green">Pass</span>' : '<span class="pill red">Fail</span>';
        const approval = r.inProgress ? '' : `<small>${escapeHtml((r.approvalStatus || 'pending').replace(/^./, (c: string) => c.toUpperCase()))}</small>`;
        return `<tr>
          <td class="muted">${n}</td>
          <td><b>${escapeHtml(r.student?.name || 'Unknown student')}</b><small>${escapeHtml(r.student?.email || '')}</small></td>
          ${rounds.map(t => partCell(r, t)).join('')}
          ${scoreCell}
          <td class="c">${result}${approval}</td>
        </tr>`;
      };
      const absentRow = (s: AbsentStudent, n: number) => `<tr class="row-absent">
          <td class="muted">${n}</td>
          <td><b>${escapeHtml(s.name)}</b><small>${escapeHtml(s.email)}${s.branch || s.joiningYear ? ` · ${escapeHtml([s.branch, s.joiningYear].filter(Boolean).join(' · '))}` : ''}</small></td>
          ${rounds.map(() => `<td class="c step-cell"><span class="pill ${examClosed ? 'red' : 'grey'}">${escapeHtml(absentWord)}</span></td>`).join('')}
          <td class="c step-cell total muted">—</td>
          <td class="c">${examClosed ? '<span class="pill red">Fail</span><small>Absent</small>' : '<span class="pill grey">Not started</span>'}</td>
        </tr>`;

      const shownRows = onlyAbsent ? [] : rows;
      const shownAbsent = absentRes ? absentRows : [];
      const stepHead = (label: string, step: number, last = false) =>
        `<th class="c step"><span class="step-in"><i>${step}</i>${escapeHtml(label)}</span>${last ? '' : '<span class="step-arrow">›</span>'}</th>`;
      const tableHtml = shownRows.length + shownAbsent.length === 0
        ? '<p class="empty">No eligible students for this exam yet.</p>'
        : `<h2 class="sec">Results <span>${shownRows.length + shownAbsent.length} student${shownRows.length + shownAbsent.length === 1 ? '' : 's'}${shownAbsent.length ? ` · ${shownAbsent.length} ${escapeHtml(absentWord.toLowerCase())}` : ''}</span></h2>
        <table class="steps">
          <thead><tr>
            <th style="width:36px">#</th>
            <th class="step-first"><span class="step-in">Student</span><span class="step-arrow">›</span></th>
            ${rounds.map((t, i) => stepHead(partName(t), i + 1)).join('')}
            ${stepHead('Total score', rounds.length + 1)}
            ${stepHead('Result', rounds.length + 2, true)}
          </tr></thead>
          <tbody>
            ${shownRows.map((r, i) => attemptedRow(r, i + 1)).join('')}
            ${shownAbsent.map((s, i) => absentRow(s, shownRows.length + i + 1)).join('')}
          </tbody>
        </table>`;

      openPrintableReport(`Results — ${examTitle}`,
        reportBrandHtml('Assessment Results Report', `${examTitle}${filterRoundType ? ` · ${REPORT_ROUND_LABEL[filterRoundType] || filterRoundType}` : ''}`),
        `<div class="sums">${summary}</div>
         ${tableHtml}`,
        `.sums { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 24px; }
         .sec { margin: 24px 0 10px; font-size: 15px; color: #111827; }
         .sec span { margin-left: 8px; color: #6b7280; font-size: 12px; font-weight: 500; }
         .sec:first-of-type { margin-top: 0; }
         /* KPI cards */
         .kpi { --c: #f97316; --soft: #fff7ed; display: flex; gap: 14px; padding: 16px 16px 14px; border: 1px solid #e5e7eb; border-top: 3px solid var(--c); border-radius: 12px; background: #fff; box-shadow: 0 2px 10px rgba(17,24,39,.05); }
         .kpi.blue { --c: #2563eb; --soft: #eff6ff; } .kpi.orange { --c: #f97316; --soft: #fff7ed; }
         .kpi.green { --c: #16a34a; --soft: #f0fdf4; } .kpi.purple { --c: #7c3aed; --soft: #f5f3ff; }
         .kpi-ic { display: grid; place-items: center; width: 42px; height: 42px; flex: 0 0 42px; border-radius: 12px; background: var(--soft); color: var(--c); }
         .kpi-ic svg { width: 20px; height: 20px; }
         .kpi-main { flex: 1; min-width: 0; }
         .kpi-label { display: block; color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
         .kpi-num { margin: 2px 0 8px; color: #111827; font-size: 26px; font-weight: 800; line-height: 1.1; }
         .kpi-num small { color: #6b7280; font-size: 12.5px; font-weight: 600; }
         .kpi-bar { display: flex; height: 6px; overflow: hidden; border-radius: 99px; background: #f1f2f4; }
         .kpi-bar i { display: block; height: 100%; }
         .kpi-bar i.blue { background: #2563eb; } .kpi-bar i.orange { background: #f97316; } .kpi-bar i.purple { background: #7c3aed; }
         .kpi-bar i.green { background: #22c55e; } .kpi-bar i.red { background: #ef4444; } .kpi-bar i.amber { background: #f59e0b; } .kpi-bar i.grey { background: #9ca3af; }
         .kpi-bar:not(.seg) i { border-radius: 99px; }
         .kpi-sub { display: block; margin-top: 7px; color: #6b7280; font-size: 11.5px; }
         .kpi-sub b { color: #111827; }
         .kpi-legend { display: flex; flex-wrap: wrap; gap: 3px 10px; }
         .kpi-legend > span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
         .kpi-legend em { display: inline-block; width: 8px; height: 8px; border-radius: 2px; }
         .kpi-legend em.green { background: #22c55e; } .kpi-legend em.red { background: #ef4444; } .kpi-legend em.amber { background: #f59e0b; } .kpi-legend em.grey { background: #9ca3af; }
         table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
         thead th { padding: 9px 10px; background: #fff4ea; color: #9a3d00; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; text-align: left; border-bottom: 2px solid #ffd2a8; }
         tbody td { padding: 9px 10px; border-bottom: 1px solid #eef0f3; vertical-align: top; }
         tbody tr:nth-child(even) td { background: #fcfcfd; }
         td small { display: block; color: #6b7280; font-size: 11px; margin-top: 2px; }
         .c { text-align: center; }
         .muted { color: #9ca3af; }
         .pill { display: inline-block; padding: 2px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
         .pill.green { background: #dcfce7; color: #166534; } .pill.red { background: #fee2e2; color: #991b1b; } .pill.grey { background: #f3f4f6; color: #4b5563; } .pill.amber { background: #fef3c7; color: #92400e; }
         .empty { padding: 40px; text-align: center; color: #6b7280; }
         thead { display: table-header-group; } tr { page-break-inside: avoid; }
         /* Stepper header: Student › ① Part A › ② Part B › ③ Total score › ④ Result */
         table.steps thead th { position: relative; padding: 10px 18px 10px 10px; white-space: nowrap; }
         .step-in { display: inline-flex; align-items: center; gap: 7px; }
         .step-in i { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #f97316; color: #fff; font-size: 10.5px; font-style: normal; font-weight: 800; }
         .step-arrow { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); color: #fdba74; font-size: 20px; font-weight: 300; line-height: 1; }
         table.steps td.step-cell b { display: block; font-size: 14px; color: #111827; }
         table.steps td.step-cell.is-pass small { color: #15803d; font-weight: 600; }
         table.steps td.step-cell.is-fail small { color: #b91c1c; font-weight: 600; }
         table.steps td.total { background: #fffaf5 !important; }
         table.steps td.total b { color: #c2410c; }
         table.steps tr.row-absent td { color: #6b7280; }
         table.steps td small { margin-top: 3px; }`);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to build the results report');
    } finally {
      setExportingReport(false);
    }
  };

  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedResult, setSelectedResult] = useState<Result | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approveComments, setApproveComments] = useState('');
  const [approving, setApproving] = useState(false);
  const [selectedRoundTypes, setSelectedRoundTypes] = useState<string[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selectedSubmissions, setSelectedSubmissions] = useState<string[]>([]);
  const [showBulkApproveModal, setShowBulkApproveModal] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    roundType: filterRoundType || ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 30;
  const [exams, setExams] = useState<{ id: string; title: string }[]>([]);
  // Opened for one exam: show that exam straight away (not every exam's results first)
  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExamId || '');
  const examsLoadedRef = React.useRef(false);
  const [detailedAnswers, setDetailedAnswers] = useState<any[]>([]);
  const [answersLoading, setAnswersLoading] = useState(false);
  const [rescoring, setRescoring] = useState(false);
  const [showLiveStudentsModal, setShowLiveStudentsModal] = useState(false);
  const [liveStudents, setLiveStudents] = useState<LiveStudent[]>([]);
  const [selectedLiveExamId, setSelectedLiveExamId] = useState<string>('');
  const [liveStudentsLoading, setLiveStudentsLoading] = useState(false);
  const [liveStudentsError, setLiveStudentsError] = useState('');

  useEffect(() => {
    fetchStats(selectedExamId || undefined);
  }, [selectedExamId]);

  // Eligible students who never opened this exam (so the admin can see who didn't attend)
  const [absent, setAbsent] = useState<{ examEnded: boolean; data: AbsentStudent[] } | null>(null);
  const fetchAbsent = async (examId: string): Promise<{ examEnded: boolean; data: AbsentStudent[] } | null> => {
    if (!token || !examId) return null;
    try {
      const res = await axios.get(`${baseURL}/api/assessment/admin/exams/${examId}/not-attempted`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return res.data?.success ? { examEnded: !!res.data.examEnded, data: res.data.data || [] } : null;
    } catch (err) {
      console.error('Failed to fetch not-attempted students:', err);
      return null;
    }
  };
  useEffect(() => {
    let alive = true;
    setAbsent(null);
    if (selectedExamId) fetchAbsent(selectedExamId).then(r => { if (alive) setAbsent(r) });
    return () => { alive = false };
  }, [selectedExamId, token]);
  const absentView = filters.status === NOT_ATTEMPTED;
  const absentLabel = absent?.examEnded ? 'Absent' : 'Not started';
  const absentShown = (absent?.data || []).filter(s => {
    const q = filters.search.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
  });
  // ── Details view: one section per part, in the exam's order ──
  // The exam's parts in order (Part A, Part B…) and the submitted parts — declared here, above
  // the helpers below that read them during render
  const [detailExam, setDetailExam] = useState<{ format: string; rounds: { roundType: string; pointsPerQuestion?: number; passPercentage?: number }[] } | null>(null);
  const [detailCompleted, setDetailCompleted] = useState<string[]>([]);
  const detailOrder = (detailExam?.rounds || []).map(r => r.roundType);
  const partIndex = (t: string) => { const i = detailOrder.indexOf(t); return i >= 0 ? i : REPORT_ROUND_ORDER.indexOf(t) + 10 };
  const partLabel = (t: string) => {
    const base = REPORT_ROUND_LABEL[t] || t.toUpperCase();
    const i = detailOrder.indexOf(t);
    return detailOrder.length > 1 && i >= 0 ? `Part ${'ABCDE'[i]} · ${base}` : `${base} Round`;
  };
  const partResult = (t: string) => (selectedResult?.roundResults || []).find((r: any) => r.roundType === t);
  const partSubmitted = (t: string) => !!partResult(t) || detailCompleted.includes(t) || (selectedResult?.completedRounds || []).includes(t);
  const marksPerQuestion = (t: string) => detailExam?.rounds.find(r => r.roundType === t)?.pointsPerQuestion || 1;
  // Score chip for a part's section header: marks, percentage, passed / failed
  const PartScore = ({ t }: { t: string }) => {
    const r = partResult(t);
    if (!r) return partSubmitted(t)
      ? <span className="part-score none" title="This part was submitted but no score was saved — use Re-score, or let the student retake">Not scored</span>
      : <span className="part-score none">Not submitted</span>;
    return (
      <span className={`part-score ${r.passed ? 'ok' : 'bad'}`}>
        <b>{r.score}/{r.total}</b> marks · {Number(r.percentage || 0).toFixed(1)}% · {r.passed ? 'Passed' : 'Failed'}
      </span>
    );
  };

  // ── Admin grading: set / correct one part's score by hand ──
  const [editScore, setEditScore] = useState<{ t: string; score: string; total: string; note: string } | null>(null);
  const [savingScore, setSavingScore] = useState(false);
  const [scoreError, setScoreError] = useState('');
  // AI evaluation score for the coding part (average over its problems), out of 100.
  // A function, not a value: codeSubmissions is declared further down this component.
  const getAiCodingScore = (): number | null => {
    const evals = codeSubmissions.map((s: any) => s.aiEvaluation?.score).filter((v: any) => typeof v === 'number');
    return evals.length ? Math.round(evals.reduce((a: number, b: number) => a + b, 0) / evals.length) : null;
  };
  const openScoreEditor = (t: string) => {
    const r: any = partResult(t);
    const defaultTotal = r?.total
      || (t === 'coding' ? 100 : (detailExam?.rounds.find(x => x.roundType === t) as any)?.pickCount * marksPerQuestion(t))
      || 10;
    setScoreError('');
    setEditScore({ t, score: r ? String(r.score ?? 0) : '', total: String(defaultTotal), note: r?.gradeNote || '' });
  };
  const saveScore = async () => {
    if (!editScore || !selectedResult) return;
    const score = Number(editScore.score);
    const total = Number(editScore.total);
    if (editScore.score.trim() === '' || !Number.isFinite(score)) { setScoreError('Enter the score'); return }
    if (!Number.isFinite(total) || total <= 0) { setScoreError('Total marks must be more than 0'); return }
    if (score < 0 || score > total) { setScoreError(`Score must be between 0 and ${total}`); return }
    setSavingScore(true);
    setScoreError('');
    try {
      await axios.put(`${baseURL}/api/assessment/admin/results/${selectedResult._id}/round-score`,
        { roundType: editScore.t, score, total, note: editScore.note },
        { headers: { Authorization: `Bearer ${token}` } });
      setEditScore(null);
      // Reload the details (every part's score + the overall result) and the list
      await fetchDetailedAnswers(selectedResult._id);
      fetchResults();
      fetchStats(selectedExamId || undefined);
    } catch (err: any) {
      setScoreError(err?.response?.data?.error || 'Could not save the score');
    } finally {
      setSavingScore(false);
    }
  };
  // "Edit score" button + the inline editor, for a part's section
  const EditScoreButton = ({ t }: { t: string }) => (
    <button type="button" className="srx-edit-btn" onClick={() => openScoreEditor(t)} title="Set or correct this part's marks">
      <FaEdit /> {partResult(t) ? 'Edit score' : 'Give score'}
    </button>
  );
  const scoreEditorFor = (t: string) => {
    if (!editScore || editScore.t !== t) return null;
    const s = Number(editScore.score), tot = Number(editScore.total);
    const pct = Number.isFinite(s) && Number.isFinite(tot) && tot > 0 && editScore.score !== '' ? (s / tot) * 100 : null;
    const aiCodingScore = t === 'coding' ? getAiCodingScore() : null;
    return (
      <div className="srx-grade">
        <div className="srx-grade-row">
          <label>
            <span>Score</span>
            <input type="number" min={0} step="any" value={editScore.score} autoFocus
              onChange={e => setEditScore({ ...editScore, score: e.target.value })}
              onKeyDown={e => { if (e.key === 'Enter') saveScore() }} />
          </label>
          <span className="srx-grade-of">/</span>
          <label>
            <span>Total marks</span>
            <input type="number" min={1} step="any" value={editScore.total}
              onChange={e => setEditScore({ ...editScore, total: e.target.value })}
              onKeyDown={e => { if (e.key === 'Enter') saveScore() }} />
          </label>
          <div className="srx-grade-pct">
            {pct != null ? <><b>{pct.toFixed(1)}%</b> · {pct >= passMarkOf(t) ? <em className="ok">Pass</em> : <em className="bad">Fail</em>} (pass mark {passMarkOf(t)}%)</> : <span>Enter marks</span>}
          </div>
          {t === 'coding' && aiCodingScore != null && (
            <button type="button" className="srx-grade-ai" onClick={() => setEditScore({ ...editScore, score: String(aiCodingScore), total: '100' })}>
              🤖 Use AI score ({aiCodingScore}/100)
            </button>
          )}
        </div>
        <label className="srx-grade-note">
          <span>Note (optional)</span>
          <input type="text" maxLength={500} placeholder="Why this score — e.g. marked from the AI evaluation" value={editScore.note}
            onChange={e => setEditScore({ ...editScore, note: e.target.value })} />
        </label>
        {scoreError && <div className="srx-grade-err"><FaExclamationTriangle /> {scoreError}</div>}
        <div className="srx-grade-actions">
          <button type="button" className="srx-grade-btn" onClick={() => { setEditScore(null); setScoreError('') }} disabled={savingScore}>Cancel</button>
          <button type="button" className="srx-grade-btn primary" onClick={saveScore} disabled={savingScore}>
            {savingScore ? <Spinner size="sm" animation="border" /> : <FaCheckCircle />} Save score
          </button>
        </div>
      </div>
    );
  };
  // Shown under a part's header when an admin set its score
  const gradedNote = (t: string) => {
    const r: any = partResult(t);
    if (!r || r.gradedBy !== 'admin') return null;
    return (
      <div className="srx-graded">
        <FaEdit /> Score set by {r.gradedByName || 'admin'}{r.gradedAt ? ` on ${new Date(r.gradedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
        {r.autoTotal ? <span> · system score was {r.autoScore ?? 0}/{r.autoTotal}</span> : null}
        {r.gradeNote ? <span> · “{r.gradeNote}”</span> : null}
      </div>
    );
  };

  // Report sheet pieces
  const partKicker = (t: string) => { const i = detailOrder.indexOf(t); return detailOrder.length > 1 && i >= 0 ? `Part ${'ABCDE'[i]}` : 'Round' };
  const partName = (t: string) => REPORT_ROUND_LABEL[t] || t.toUpperCase();
  const passMarkOf = (t: string) => detailExam?.rounds.find(r => r.roundType === t)?.passPercentage ?? 40;
  // Every part to show for the open result, in the exam's order
  const detailParts: string[] = selectedResult
    ? Array.from(new Set([...detailOrder, ...(selectedResult.roundResults || []).map((r: any) => r.roundType)]))
        .filter(t => !filterRoundType || t === filterRoundType)
        .sort((a, b) => partIndex(a) - partIndex(b))
    : [];
  const unscoredParts = detailParts.filter(t => partSubmitted(t) && !partResult(t));
  // Overall box on the profile card
  const overall = (() => {
    if (!selectedResult) return null;
    const scored = detailParts.filter(t => partResult(t));
    if (!scored.length) {
      return unscoredParts.length
        ? { tone: 'warn', icon: FaExclamationTriangle, label: 'Not scored', sub: 'Scores weren’t saved' }
        : { tone: 'muted', icon: FaHourglassHalf, label: 'In progress', sub: 'Nothing submitted yet' };
    }
    const pct = `${Number(selectedResult.finalPercentage || 0).toFixed(1)}% overall`;
    const pending = selectedResult.approvalStatus !== 'approved' ? ' · awaiting approval' : '';
    return selectedResult.resultStatus === 'passed'
      ? { tone: 'ok', icon: FaTrophy, label: 'Passed', sub: pct + pending }
      : { tone: 'bad', icon: FaTimesCircle, label: 'Failed', sub: pct + pending };
  })();
  const brandName = tenant?.name?.trim() || 'Eklav';
  const brandIsEklav = brandName.toLowerCase() === 'eklav';
  const brandLogo = !brandIsEklav && tenant?.logo
    ? <img src={tenant.logo} alt={brandName} />
    : brandIsEklav ? <img src={eklavLogo} alt="EKLAV" /> : <strong className="srx-brand-name">{brandName}</strong>;

  // Table of eligible students who never opened the exam (shared by the filter view and the section below)
  const absentTable = (
    <div className="aui-table-scroll">
      <table className="aui-table">
        <thead>
          <tr>
            <th style={{ width: 44 }}>#</th>
            <th>Student</th>
            <th>Batch</th>
            <th style={{ width: 150 }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {absentShown.map((s, i) => (
            <tr key={s.id}>
              <td><span className="aui-num">{i + 1}</span></td>
              <td>
                <div className="aui-person">
                  <span className="aui-avatar">{initialsOf(s.name || '?')}</span>
                  <div className="aui-stack"><strong>{s.name}</strong><small>{s.email}</small></div>
                </div>
              </td>
              <td><span className="aui-num">{[s.branch, s.joiningYear].filter(Boolean).join(' · ') || '—'}</span></td>
              <td>
                <span className={`aui-badge ${absent?.examEnded ? 'aui-badge-red' : 'aui-badge-muted'}`} title={absent?.examEnded ? 'The exam has closed — this student never opened it' : "Hasn't opened the exam yet"}>
                  {absent?.examEnded ? <FaTimesCircle size={9} /> : <FaClock size={9} />} {absentLabel}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  useEffect(() => {
    if (filterRoundType !== undefined) {
      setFilters(f => ({ ...f, roundType: filterRoundType }));
    }
  }, [filterRoundType]);

  // Poll for live students when modal is open
  useEffect(() => {
    if (showLiveStudentsModal && selectedLiveExamId) {
      const pollInterval = setInterval(() => {
        fetchLiveStudents(undefined, true);
      }, 3000); // Poll every 3 seconds
      return () => clearInterval(pollInterval);
    }
  }, [showLiveStudentsModal, selectedLiveExamId]);

  useEffect(() => {
    fetchResults();
  }, [currentPage, filters.search, filters.status, filters.roundType, selectedExamId]);

  const fetchLiveStudents = async (examId?: string, isBackgroundPoll = false) => {
    const targetExamId = examId || selectedLiveExamId;
    if (!targetExamId || !token) return;
    try {
      if (!isBackgroundPoll) {
        setLiveStudentsLoading(true);
      }
      setLiveStudentsError('');
      const response = await axios.get(
        `${baseURL}/api/assessment/admin/exams/${targetExamId}/live-students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const payload = response.data?.data ?? response.data?.students ?? response.data?.liveStudents ?? [];

      if (response.data?.success && Array.isArray(payload)) {
        // Normalize multiple backend shapes into one structure the UI can render safely.
        const normalizedStudents: LiveStudent[] = payload.map((entry: any, idx: number) => {
          const studentId =
            entry?.studentId ||
            entry?.student?._id ||
            entry?.student?.id ||
            entry?.userId ||
            entry?._id ||
            `temp-${idx}`;

          const name =
            entry?.name ||
            entry?.studentName ||
            entry?.student?.name ||
            'N/A';

          const email =
            entry?.email ||
            entry?.studentEmail ||
            entry?.student?.email ||
            'N/A';

          const status =
            entry?.status ||
            entry?.examStatus ||
            'in-progress';

          const joinedAt =
            entry?.joinedAt ||
            entry?.startedAt ||
            entry?.startTime ||
            entry?.createdAt ||
            new Date().toISOString();

          const lastSeenAt =
            entry?.lastSeenAt ||
            entry?.updatedAt ||
            null;

          return { studentId, name, email, status, joinedAt, lastSeenAt };
        });

        setLiveStudents((prevStudents) => {
          // First load: oldest at top, newest at bottom.
          if (!prevStudents.length) {
            return normalizedStudents.sort(
              (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
            );
          }

          const incomingById = new Map(normalizedStudents.map((s) => [s.studentId, s]));
          const merged: LiveStudent[] = [];

          // Keep current rows stable and only update changed fields.
          prevStudents.forEach((existing) => {
            const latest = incomingById.get(existing.studentId);
            if (latest) {
              merged.push({ ...existing, ...latest });
              incomingById.delete(existing.studentId);
            }
          });

          // Append only newly joined students at the bottom.
          const newcomers = Array.from(incomingById.values()).sort(
            (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
          );

          return [...merged, ...newcomers];
        });
      } else {
        setLiveStudents([]);
        setLiveStudentsError('Live students API response format is invalid.');
      }
    } catch (err: any) {
      console.error('Failed to fetch live students:', err);
      setLiveStudents([]);
      setLiveStudentsError(err?.response?.data?.error || 'Failed to fetch live students.');
    } finally {
      if (!isBackgroundPoll) {
        setLiveStudentsLoading(false);
      }
    }
  };

  const openLiveStudentsModal = (examId: string) => {
    setSelectedLiveExamId(examId);
    setShowLiveStudentsModal(true);
    setLiveStudentsError('');
    fetchLiveStudents(examId);
  };

  const fetchResults = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await axios.get(`${baseURL}/api/assessment/admin/results`, {
        params: {
          page: currentPage,
          limit: itemsPerPage,
          search: filters.search,
          // "Not attempted" is a view of its own (students with no submission at all)
          status: filters.status === NOT_ATTEMPTED ? undefined : filters.status,
          roundType: filters.roundType,
          examId: selectedExamId || undefined
        },
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        const rawResults: Result[] = Array.isArray(response.data.data) ? response.data.data : [];
        // Every student who started is listed — including ones mid-exam (marked "In progress")
        const validResults = rawResults;

        // Client-side exam filter — backend may return cross-exam results
        const examFiltered = selectedExamId
          ? validResults.filter((r) => r.exam.id === selectedExamId)
          : validResults;
        setResults(examFiltered);
        setTotalPages(response.data.totalPages);

        // Build exam list only once (from the first unfiltered call).
        // Subsequent filtered calls must NOT overwrite it or the dropdown loses all other options.
        if (!examsLoadedRef.current) {
          const uniqueExams = new Map<string, { id: string; title: string; createdAt?: string }>();
          rawResults.forEach((result: Result) => {
            if (result.exam?.id && !uniqueExams.has(result.exam.id)) {
              uniqueExams.set(result.exam.id, {
                id: result.exam.id,
                title: result.exam.title,
                createdAt: result.createdAt
              });
            }
          });
          const examList = Array.from(uniqueExams.values());
          examList.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
          setExams(examList);
          examsLoadedRef.current = true;
          // Default to the provided exam or the latest
          // The exam this view was opened for always wins — it may simply not be in this first page
          if (defaultExamId) {
            setSelectedExamId(defaultExamId);
          } else if (examList.length > 0) {
            setSelectedExamId(examList[0].id);
          }
        }
      }
    } catch (err: any) {
      console.error('Fetch error:', err);
      setError(err.response?.data?.error || 'Failed to fetch results');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async (examId?: string) => {
    try {
      const response = await axios.get(`${baseURL}/api/assessment/admin/results/stats/summary`, {
        params: examId ? { examId } : {},
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  const handleApprove = async (status: 'approved' | 'rejected') => {
    if (!selectedResult) return;

    try {
      setApproving(true);
      const response = await axios.put(
        `${baseURL}/api/assessment/admin/results/${selectedResult._id}/approve`,
        { approvalStatus: status, comments: approveComments, roundTypes: selectedRoundTypes },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        await fetchResults();
        await fetchStats(selectedExamId || undefined);
        setShowApproveModal(false);
        setSelectedResult(null);
        setApproveComments('');
        setSelectedRoundTypes([]);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update approval status');
    } finally {
      setApproving(false);
    }
  };

  const handleBulkApprove = async (status: 'approved' | 'rejected') => {
    if (selectedSubmissions.length === 0) return;
    
    try {
      setApproving(true);
      const response = await axios.post(
        `${baseURL}/api/assessment/admin/results/bulk-approve`,
        { 
          submissionIds: selectedSubmissions, 
          approvalStatus: status,
          comments: approveComments 
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (response.data.success) {
        await fetchResults();
        await fetchStats(selectedExamId || undefined);
        setShowBulkApproveModal(false);
        setSelectedSubmissions([]);
        setApproveComments('');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to bulk approve');
    } finally {
      setApproving(false);
    }
  };

  const handleSelectAll = () => {
    if (selectedSubmissions.length === results.length && results.length > 0) {
      setSelectedSubmissions([]);
    } else {
      setSelectedSubmissions(results.map(r => r._id));
    }
  };

  const handleSelectOne = (id: string) => {
    if (selectedSubmissions.includes(id)) {
      setSelectedSubmissions(selectedSubmissions.filter(s => s !== id));
    } else {
      setSelectedSubmissions([...selectedSubmissions, id]);
    }
  };

  const [englishAnswers, setEnglishAnswers] = useState<any[]>([]);
  const [codeSubmissions, setCodeSubmissions] = useState<any[]>([]);
  const [aiEvaluating, setAiEvaluating] = useState<string | null>(null);

  const fetchDetailedAnswers = async (resultId: string) => {
    try {
      setAnswersLoading(true);
      setDetailedAnswers([]);
      setEnglishAnswers([]);
      setCodeSubmissions([]);
      setDetailExam(null);
      setDetailCompleted([]);
      const res = await axios.get(`${baseURL}/api/assessment/admin/results/${resultId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        const d = res.data.data || {};
        setDetailedAnswers(d.detailedAnswers || []);
        setEnglishAnswers(d.englishAnswers || []);
        setCodeSubmissions(d.codeSubmissions || []);
        setDetailExam(d.examDetails?.rounds ? { format: d.examDetails.format || 'separate', rounds: d.examDetails.rounds } : null);
        setDetailCompleted(d.completedRounds || []);
        // Keep the open result in sync with the latest saved scores (e.g. after a re-score)
        setSelectedResult(prev => prev && prev._id === resultId
          ? { ...prev, roundResults: d.roundResults || prev.roundResults, totalScore: d.totalScore ?? prev.totalScore, finalPercentage: d.finalPercentage ?? prev.finalPercentage, resultStatus: d.resultStatus || prev.resultStatus }
          : prev);
      }
    } catch (err) {
      console.error('Failed to fetch detailed answers', err);
    } finally {
      setAnswersLoading(false);
    }
  };

  const handleRescore = async () => {
    if (!selectedResult) return;
    try {
      setRescoring(true);
      const res = await axios.post(
        `${baseURL}/api/assessment/admin/results/${selectedResult._id}/rescore`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        // Refresh answers display and result list
        // Re-loading the details also brings every part's updated score (not just the re-scored part's)
        await fetchDetailedAnswers(selectedResult._id);
        await fetchResults();
        alert(res.data.message);
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Re-score failed');
    } finally {
      setRescoring(false);
    }
  };

  const handleDownloadReport = () => {
    if (!selectedResult) return;

    const correctCount = detailedAnswers.filter(a => a.isCorrect === true).length;
    const totalCount = detailedAnswers.length;

    const answersHTML = detailedAnswers.length > 0 ? detailedAnswers.map((ans, idx) => {
      const isFill = (ans.questionType || '').toUpperCase() === 'FILL';
      const isCode = (ans.questionType || '').toUpperCase() === 'CODE';
      const typeLabel = isCode ? 'CODE' : isFill ? 'FILL' : 'MCQ';
      const isCorrect = ans.isCorrect === true;
      const isWrong = ans.isCorrect === false;
      const borderColor = isCorrect ? '#28a745' : isWrong ? '#dc3545' : '#ccc';
      const statusIcon = isCorrect ? '✓' : isWrong ? '✗' : '—';
      const statusColor = isCorrect ? '#28a745' : isWrong ? '#dc3545' : '#999';

      const optionsHTML = !isFill && ans.options?.length > 0
        ? `<div style="margin:6px 0 8px 0; display:flex; flex-wrap:wrap; gap:6px;">
            ${ans.options.map((opt: any) => {
              const isSel = opt.key === ans.selectedOption;
              const isCorr = opt.key === ans.correctAnswer;
              return `<span style="padding:3px 10px; border-radius:4px; font-size:12px; font-weight:600;
                background:${isCorr ? '#d4edda' : isSel && !isCorr ? '#f8d7da' : '#f5f5f5'};
                border:1px solid ${isCorr ? '#28a745' : isSel && !isCorr ? '#dc3545' : '#ddd'};
                color:${isCorr ? '#155724' : isSel && !isCorr ? '#721c24' : '#555'};">
                ${opt.key}. ${opt.text}${isCorr ? ' ✓' : isSel && !isCorr ? ' ✗' : ''}
              </span>`;
            }).join('')}
           </div>` : '';

      return `<div style="border:1px solid ${borderColor}; border-radius:8px; padding:14px 16px; margin-bottom:10px; background:#fff;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
          <div style="display:flex; gap:8px; flex:1;">
            <span style="color:#999; font-size:12px; min-width:24px; padding-top:2px;">Q${idx + 1}.</span>
            <span style="font-size:14px; color:#111; line-height:1.5;">${ans.questionText || '—'}</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-shrink:0; margin-left:12px;">
            <span style="background:${isFill ? '#d4edda' : '#fff3e0'}; color:${isFill ? '#155724' : '#e65100'}; border:1px solid ${isFill ? '#28a745' : '#ff7a00'}; border-radius:20px; padding:1px 9px; font-size:10px; font-weight:700;">
              ${typeLabel}
            </span>
            <span style="font-size:18px; font-weight:700; color:${statusColor};">${statusIcon}</span>
          </div>
        </div>
        ${optionsHTML}
        ${isCode ? `<div style="padding-left:32px;">
          <div style="color:#666; font-size:12px; margin-bottom:6px;">Language: ${escapeHtml(ans.language || 'Not selected')} · Tests passed: ${ans.codePassedTests ?? 0}/${ans.codeTotalTests ?? 0}</div>
          <pre style="margin:0; padding:10px 12px; background:#f7f7f7; border:1px solid #ddd; border-radius:6px; font-size:11px; white-space:pre-wrap; word-break:break-word;">${escapeHtml(ans.selectedOption || 'No code submitted')}</pre>
        </div>` : `<div style="display:flex; gap:10px; flex-wrap:wrap; padding-left:32px;">
          <span style="background:#f5f5f5; border-radius:4px; padding:4px 10px; font-size:12px;">
            <span style="color:#999;">Student: </span>
            <span style="font-weight:600; color:${statusColor};">${ans.selectedOption || '(no answer)'}</span>
          </span>
          ${ans.correctAnswer ? `<span style="background:#f5f5f5; border-radius:4px; padding:4px 10px; font-size:12px;">
            <span style="color:#999;">Correct: </span>
            <span style="font-weight:600; color:#28a745;">${ans.correctAnswer}</span>
          </span>` : ''}
        </div>`}
      </div>`;
    }).join('') : '<p style="color:#999; text-align:center;">No answer data available</p>';

    const css = `
    .section { margin-bottom: 24px; }
    .section-title { font-size: 15px; font-weight: 700; color: #ff7a00; border-bottom: 2px solid #ff7a00; padding-bottom: 6px; margin-bottom: 14px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; }
    .info-item { display: flex; justify-content: space-between; border-bottom: 1px solid #eee; padding: 5px 0; font-size: 13px; }
    .info-label { color: #777; }
    .info-value { font-weight: 600; }
    .score-box { background: ${selectedResult.resultStatus === 'passed' ? '#d4edda' : '#f8d7da'}; border: 1px solid ${selectedResult.resultStatus === 'passed' ? '#28a745' : '#dc3545'}; border-radius: 8px; padding: 16px; display: flex; justify-content: space-around; margin-bottom: 24px; text-align: center; }
    .score-item span { display: block; font-size: 12px; color: #777; margin-bottom: 4px; }
    .score-item strong { font-size: 20px; font-weight: 700; color: ${selectedResult.resultStatus === 'passed' ? '#155724' : '#721c24'}; }
  `;

    const body = `
  <div class="section">
    <div class="section-title">Student Information</div>
    <div class="info-grid">
      <div class="info-item"><span class="info-label">Name</span><span class="info-value">${selectedResult.student.name || 'N/A'}</span></div>
      <div class="info-item"><span class="info-label">Email</span><span class="info-value">${selectedResult.student.email || 'N/A'}</span></div>
      <div class="info-item"><span class="info-label">Exam</span><span class="info-value">${selectedResult.exam.title}</span></div>
      <div class="info-item"><span class="info-label">Submitted</span><span class="info-value">${formatDate(selectedResult.createdAt)}</span></div>
    </div>
  </div>

  <div class="score-box">
    <div class="score-item"><span>Total Score</span><strong>${selectedResult.totalScore}</strong></div>
    <div class="score-item"><span>Percentage</span><strong>${selectedResult.finalPercentage?.toFixed(1)}%</strong></div>
    <div class="score-item"><span>Result</span><strong>${selectedResult.resultStatus?.toUpperCase()}</strong></div>
    <div class="score-item"><span>Correct Answers</span><strong>${correctCount} / ${totalCount}</strong></div>
  </div>

  <div class="section">
    <div class="section-title">Student Answers</div>
    ${answersHTML}
  </div>`;

    openPrintableReport(
      `Report — ${selectedResult.student.name || 'Student'}`,
      reportBrandHtml('Student Assessment Report', `${selectedResult.exam.title} · ${selectedResult.student.name || 'Student'}`),
      body,
      css,
    );
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      'in-progress': 'warning',
      'completed': 'success',
      'pending': 'info',
      'failed': 'danger',
      'passed': 'success'
    };
    return <Badge bg={variants[status] || 'secondary'}>{status}</Badge>;
  };

  const getApprovalBadge = (status: string, roundResults?: any[]) => {
    if (roundResults && roundResults.length > 0) {
      const anyApproved = roundResults.some((r: any) => r.approvalStatus === 'approved');
      const allApproved = roundResults.every((r: any) => r.approvalStatus === 'approved');
      const anyRejected = roundResults.some((r: any) => r.approvalStatus === 'rejected');
      if (anyRejected) return <Badge bg="danger"><FaTimesCircle className="me-1" /> Rejected</Badge>;
      if (allApproved) return <Badge bg="success"><FaCheckCircle className="me-1" /> Approved</Badge>;
      if (anyApproved) return <Badge style={{ background: '#f59e0b' }}><FaClock className="me-1" /> Partial</Badge>;
    }
    switch(status) {
      case 'approved':
        return <Badge bg="success"><FaCheckCircle className="me-1" /> Approved</Badge>;
      case 'rejected':
        return <Badge bg="danger"><FaTimesCircle className="me-1" /> Rejected</Badge>;
      default:
        return <Badge bg="warning"><FaClock className="me-1" /> Pending</Badge>;
    }
  };

  const getScoreColor = (percentage: number) => {
    if (percentage >= 70) return 'text-success';
    if (percentage >= 50) return 'text-warning';
    return 'text-danger';
  };

  const formatDate = (date: string) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatRelativeDuration = (date: Date) => {
    const diffMs = Date.now() - date.getTime();
    const safeDiffMs = Number.isNaN(diffMs) ? 0 : Math.max(0, diffMs);
    const totalMinutes = Math.floor(safeDiffMs / 60000);

    if (totalMinutes < 1) return 'just now';

    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;

    if (days > 0) {
      return `${days}d ${hours}h ago`;
    }

    if (hours > 0) {
      return `${hours}h ${minutes}m ago`;
    }

    return `${minutes}m ago`;
  };

  const formatJoinedDateTime = (date: Date) => {
    return date.toLocaleString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const ROUND_SHORT: Record<string, string> = { mcq: 'MCQ', coding: 'Coding', tr: 'Technical', hr: 'HR', english: 'English' };

  /* Overall approval for a row — rounds win over the legacy result-level status */
  const approvalOf = (result: Result): 'approved' | 'rejected' | 'partial' | 'pending' => {
    const rounds: any[] = result.roundResults || [];
    if (rounds.length) {
      if (rounds.some(r => r.approvalStatus === 'rejected')) return 'rejected';
      if (rounds.every(r => r.approvalStatus === 'approved')) return 'approved';
      if (rounds.some(r => r.approvalStatus === 'approved')) return 'partial';
    }
    return result.approvalStatus === 'approved' ? 'approved' : result.approvalStatus === 'rejected' ? 'rejected' : 'pending';
  };
  const APPROVAL_BADGE = {
    approved: { cls: 'aui-badge-green', label: 'Approved', icon: FaCheckCircle },
    rejected: { cls: 'aui-badge-red', label: 'Rejected', icon: FaTimesCircle },
    partial: { cls: 'aui-badge-amber', label: 'Partial', icon: FaClock },
    pending: { cls: 'aui-badge-muted', label: 'Pending', icon: FaClock },
  };

  const filtersActive = !!(filters.search || filters.status || (!filterRoundType && filters.roundType));
  const clearFilters = () => {
    setFilters({ search: '', status: '', roundType: filterRoundType || '' });
    setCurrentPage(1);
  };
  const setFilter = (key: 'search' | 'status' | 'roundType', value: string) => {
    setFilters(f => ({ ...f, [key]: value }));
    setCurrentPage(1);
  };

  const openApproval = (result: Result) => {
    setSelectedResult(result);
    setSelectedRoundTypes((result.roundResults || []).filter((r: any) => r.approvalStatus === 'approved').map((r: any) => r.roundType));
    setApproveComments((result as any).approvalComments || '');
    setShowApproveModal(true);
  };

  const pageNumbers = (() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | 'gap')[] = [1];
    if (currentPage > 3) pages.push('gap');
    for (let p = Math.max(2, currentPage - 1); p <= Math.min(totalPages - 1, currentPage + 1); p++) pages.push(p);
    if (currentPage < totalPages - 2) pages.push('gap');
    pages.push(totalPages);
    return pages;
  })();

  return (
    <div className="aui-page arx">
      {!hideHeader && (
        <PageHeader icon={FaGraduationCap} title="Assessment Results" subtitle="Monitor and manage student assessment submissions" />
      )}

      {stats && (
        <StatCards
          items={[
            { label: 'Submissions', value: stats.totalSubmissions || 0, icon: FaUsers, tone: 'orange' },
            ...(stats.inProgress ? [{ label: 'In Progress', value: stats.inProgress, icon: FaSpinner, tone: 'blue' as const }] : []),
            ...(stats.notAttempted != null ? [{ label: 'Not Attempted', value: stats.notAttempted, icon: FaUserGraduate, tone: 'red' as const }] : []),
            { label: 'Passed', value: stats.passedSubmissions || 0, icon: FaTrophy, tone: 'green' },
            { label: 'Failed', value: stats.failedSubmissions || 0, icon: FaTimesCircle, tone: 'red' },
            { label: 'Pending Approval', value: stats.pendingApproval || 0, icon: FaClock, tone: 'amber' },
            { label: 'Average Score', value: `${stats.averagePercentage?.toFixed(1) || 0}%`, icon: FaAward, tone: 'blue' },
          ]}
        />
      )}

      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Submissions</h3>
            <p>Select rows to approve in bulk · open a student to review answers</p>
          </div>
          <div className="aui-toolbar-filters">
            {!hideExamSelector && (
              <AdminSelect
                label="Exam"
                prefix="Exam:"
                value={selectedExamId}
                options={[{ value: '', label: 'All exams' }, ...exams.map(e => ({ value: e.id, label: e.title }))]}
                onChange={(v) => { setSelectedExamId(v); setCurrentPage(1); }}
              />
            )}
            <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search name or email…" />
            <AdminSelect
              label="Result"
              value={filters.status}
              options={[
                { value: '', label: 'All results' }, { value: 'passed', label: 'Passed' }, { value: 'failed', label: 'Failed' },
                ...(selectedExamId ? [{ value: NOT_ATTEMPTED, label: `Not attempted${absent ? ` (${absent.data.length})` : ''}` }] : []),
              ]}
              onChange={(v) => setFilter('status', v)}
            />
            {!filterRoundType && (
              <AdminSelect
                label="Round"
                value={filters.roundType}
                options={[{ value: '', label: 'All rounds' }, ...['mcq', 'coding', 'tr', 'hr', 'english'].map(v => ({ value: v, label: ROUND_SHORT[v] }))]}
                onChange={(v) => setFilter('roundType', v)}
              />
            )}
            {filtersActive && (
              <button type="button" className="aui-btn" onClick={clearFilters}><FaTimesCircle size={11} /> Clear</button>
            )}
            <button type="button" className="aui-btn aui-btn-primary" onClick={exportReport} disabled={exportingReport} title="Branded results report — print or save as PDF">
              {exportingReport ? <FaSpinner className="aui-spin" size={11} /> : <FaFilePdf size={11} />} Export Report
            </button>
          </div>
        </div>

        {selectedSubmissions.length > 0 && (
          <div className="arx-bulk">
            <span><b>{selectedSubmissions.length}</b> submission{selectedSubmissions.length === 1 ? '' : 's'} selected</span>
            <div>
              <button type="button" className="aui-btn aui-btn-sm" onClick={() => setSelectedSubmissions([])}>Deselect</button>
              <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" onClick={() => setShowBulkApproveModal(true)}>
                <FaCheckDouble size={11} /> Approve Selected
              </button>
            </div>
          </div>
        )}

        {absentView ? (
          !absent ? (
            <div className="aui-empty"><FaSpinner className="aui-spin" size={22} /> Loading students…</div>
          ) : absentShown.length === 0 ? (
            <EmptyState
              icon={FaCheckCircle}
              title={filters.search ? 'No students match' : 'Everyone has attempted'}
              text={filters.search ? 'Try a different search.' : 'Every eligible student has opened this exam.'}
            />
          ) : absentTable
        ) : loading ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" size={22} /> Loading results…</div>
        ) : error ? (
          <div className="aui-alert arx-alert"><FaTimesCircle /> <span>{error}</span></div>
        ) : results.length === 0 ? (
          <EmptyState
            icon={FaChartLine}
            title={filtersActive ? 'No submissions match' : 'No submissions yet'}
            text={filtersActive ? 'Try a different search or filter.' : 'Results appear here as soon as students submit this round.'}
            action={filtersActive ? <button type="button" className="aui-btn aui-btn-sm" onClick={clearFilters}>Clear filters</button> : undefined}
          />
        ) : (
          <>
            <div className="aui-table-scroll">
              <table className="aui-table">
                <thead>
                  <tr>
                    <th style={{ width: 44 }}>
                      <input
                        type="checkbox"
                        className="arx-check"
                        aria-label="Select all"
                        checked={selectedSubmissions.length === results.length && results.length > 0}
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th>Student</th>
                    <th>Round Results</th>
                    <th style={{ width: 130 }}>Approval</th>
                    <th style={{ width: 230 }} className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => {
                    const approval = APPROVAL_BADGE[approvalOf(result)];
                    const ApprovalIcon = approval.icon;
                    const rounds = (result.roundResults || []).filter((r: any) => !filterRoundType || r.roundType === filterRoundType);
                    const isSelected = selectedSubmissions.includes(result._id);
                    return (
                      <tr key={result._id} className={isSelected ? 'is-selected' : ''}>
                        <td>
                          <input type="checkbox" className="arx-check" aria-label={`Select ${result.student.name}`} checked={isSelected} onChange={() => handleSelectOne(result._id)} />
                        </td>
                        <td>
                          <div className="aui-person">
                            <span className="aui-avatar">{initialsOf(result.student.name || '?')}</span>
                            <div className="aui-stack">
                              <strong>
                                {result.student.name || 'N/A'}
                                {result.roundResults?.some((r: any) => r.violationAutoSubmit) && (
                                  <span className="aui-badge aui-badge-red arx-flag" title="Auto-submitted after a proctoring violation">
                                    <FaExclamationTriangle size={8} /> Violation
                                  </span>
                                )}
                              </strong>
                              <small>{result.student.email || 'N/A'}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="arx-rounds">
                            {rounds.length === 0 && ((result as any).inProgress
                              ? <span className="aui-badge aui-badge-muted" title="Started the exam — nothing submitted yet"><FaClock size={9} /> In progress</span>
                              : <span className="aui-num">—</span>)}
                            {rounds.map((r: any) => {
                              const approved = r.approvalStatus === 'approved';
                              const cls = approved ? (r.passed ? 'aui-badge-green' : 'aui-badge-red') : 'aui-badge-muted';
                              const Icon = approved ? (r.passed ? FaCheckCircle : FaTimesCircle) : FaClock;
                              return (
                                <span key={r.roundType} className={`aui-badge ${cls}`} title={approved ? (r.passed ? 'Passed · approved' : 'Failed · approved') : 'Awaiting approval'}>
                                  <Icon size={9} /> {ROUND_SHORT[r.roundType] || r.roundType?.toUpperCase()}
                                  <em>{r.percentage?.toFixed(0)}%</em>
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td><span className={`aui-badge ${approval.cls}`}><ApprovalIcon size={9} /> {approval.label}</span></td>
                        <td className="text-end">
                          <div className="arx-actions">
                            <button
                              type="button"
                              className="aui-btn aui-btn-sm"
                              onClick={() => { setEditScore(null); setScoreError(''); setSelectedResult(result); setShowDetailsModal(true); fetchDetailedAnswers(result._id); }}
                            >
                              <FaEye size={11} /> View
                            </button>
                            {result.approvalStatus === 'pending' ? (
                              <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => openApproval(result)}>
                                <FaCheckCircle size={11} /> Approve
                              </button>
                            ) : (
                              <button type="button" className="aui-btn aui-btn-sm" onClick={() => openApproval(result)}>
                                <FaEdit size={11} /> Edit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="aui-footer">
              <span>Page <b>{currentPage}</b> of <b>{Math.max(1, totalPages)}</b> · <b>{results.length}</b> on this page</span>
              {totalPages > 1 && (
                <div className="aui-pages">
                  <button type="button" className="aui-page-btn" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} aria-label="Previous page"><FaChevronLeft /></button>
                  {pageNumbers.map((p, i) => p === 'gap'
                    ? <span key={`gap-${i}`} className="aui-page-gap">…</span>
                    : <button type="button" key={p} className={`aui-page-btn${p === currentPage ? ' is-active' : ''}`} onClick={() => setCurrentPage(p)}>{p}</button>)}
                  <button type="button" className="aui-page-btn" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} aria-label="Next page"><FaChevronRight /></button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Who didn't attend — shown under the submissions (unless narrowed to passed / failed) */}
      {!absentView && !filters.status && selectedExamId && absent && (
        <div className="aui-card arx-absent">
          <div className="aui-toolbar">
            <div className="aui-toolbar-title">
              <h3>Not attempted <span className="arx-count">{absentShown.length}</span></h3>
              <p>
                {absent.examEnded
                  ? 'Eligible students who never opened this exam — it has closed'
                  : "Eligible students who haven't opened this exam yet"}
              </p>
            </div>
          </div>
          {absentShown.length === 0 ? (
            <EmptyState
              icon={FaCheckCircle}
              title={filters.search ? 'No students match' : 'Everyone has attempted'}
              text={filters.search ? 'Try a different search.' : 'Every eligible student has opened this exam.'}
            />
          ) : absentTable}
        </div>
      )}

      <style>{`
        .arx { padding: 1.25rem 1.5rem 1.5rem; }
        .arx-absent { margin-top: 1rem; }

        /* ── Student result: report sheet (same look as the Student Performance Report) ── */
        .srx-bar { display: flex; align-items: center; gap: 14px; padding: 10px 20px !important; background: #0d0f12 !important; border-bottom: 1px solid #23262b !important; }
        .srx-bar .btn-close { flex-shrink: 0; margin: 0 0 0 6px !important; filter: invert(1) grayscale(1); opacity: .7; }
        .srx-bar-title { display: flex; align-items: center; gap: 10px; flex: 1 1 auto; min-width: 0; color: #f3f4f6; font-size: 15px; font-weight: 700; }
        .srx-bar-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; margin-left: auto; }
        .srx-bar-actions .srx-btn { height: 36px; padding: 0 16px; font-size: 13.5px; }
        .srx-bar-actions .srx-btn.icon { width: 36px; padding: 0; justify-content: center; font-size: 15px; }
        /* ── Approve / reject modal ── */
        .apx-dialog { max-width: 920px; width: calc(100% - 32px); }
        /* Blur the page behind the modal. The results screen is itself a full-screen modal (z-index 1055),
           so this backdrop and dialog sit above it — Bootstrap's default backdrop (1050) would end up underneath. */
        .apx-backdrop { z-index: 1070 !important; }
        .apx-backdrop.show { opacity: 1 !important; background: rgba(5,6,8,.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
        .apx-modal { z-index: 1075 !important; }
        .apx-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 22px; align-items: start; }
        .apx-col { min-width: 0; }
        .apx-col .apx-sec-head { margin-top: 0; }
        .apx-fb-label { margin-top: 18px; }
        @media (max-width: 760px) { .apx-body { grid-template-columns: 1fr; } .apx-col + .apx-col .apx-sec-head { margin-top: 18px; } }
        .apx-modal .modal-content { overflow: hidden; border: 1px solid #262a30; border-radius: 18px; background: #121418; color: #e5e7eb; box-shadow: 0 24px 60px rgba(0,0,0,.55); }
        .apx-head { display: flex; align-items: center; gap: 14px; padding: 20px 22px 18px; border-bottom: 1px solid #23262b; background: linear-gradient(135deg, rgba(249,115,22,.10), rgba(124,58,237,.06) 70%, transparent); }
        .apx-avatar { display: grid; place-items: center; width: 48px; height: 48px; flex-shrink: 0; border: 2px solid rgba(249,115,22,.55); border-radius: 50%; background: rgba(249,115,22,.12); color: #fb923c; font-size: 17px; font-weight: 800; }
        .apx-who { flex: 1; min-width: 0; }
        .apx-kicker { color: #fb923c; font-size: 10.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
        .apx-who h3 { margin: 1px 0 2px; color: #f9fafb; font-size: 19px; font-weight: 800; }
        .apx-who p { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0; color: #9ca3af; font-size: 12.5px; }
        .apx-who p i { color: #4b5563; font-style: normal; }
        .apx-exam { display: inline-flex; align-items: center; gap: 5px; color: #d1d5db; font-weight: 600; }
        .apx-exam svg { color: #fb923c; }
        .apx-x { display: grid; place-items: center; width: 34px; height: 34px; flex-shrink: 0; align-self: flex-start; border: 0; border-radius: 9px; background: transparent; color: #6b7280; font-size: 17px; cursor: pointer; }
        .apx-x:hover { background: #1f2329; color: #e5e7eb; }
        .apx-body { padding: 18px 22px 6px; }
        .apx-label { display: block; color: #9ca3af; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
        .apx-label span { color: #6b7280; font-weight: 600; letter-spacing: 0; text-transform: none; }
        .apx-score { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 6px 12px; padding: 14px 16px; border: 1px solid #262a30; border-left: 4px solid #6b7280; border-radius: 12px; background: #171a1f; }
        .apx-score.ok { border-left-color: #22c55e; } .apx-score.bad { border-left-color: #ef4444; }
        .apx-score-num { margin-top: 4px; color: #f9fafb; font-size: 28px; font-weight: 800; line-height: 1.1; }
        .apx-score-num small { color: #9ca3af; font-size: 13px; font-weight: 600; }
        .apx-score-side { display: flex; align-items: center; gap: 8px; }
        .apx-score-side b { color: #f9fafb; font-size: 18px; }
        .apx-bar { grid-column: 1 / -1; height: 6px; overflow: hidden; border-radius: 99px; background: #23272d; }
        .apx-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #f97316, #fb923c); }
        .apx-score.ok .apx-bar i { background: linear-gradient(90deg, #16a34a, #22c55e); }
        .apx-score.bad .apx-bar i { background: linear-gradient(90deg, #dc2626, #f87171); }
        .apx-chip { padding: 3px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 800; }
        .apx-chip.ok { background: rgba(34,197,94,.15); color: #4ade80; } .apx-chip.bad { background: rgba(239,68,68,.15); color: #f87171; }
        .apx-sec-head { display: flex; align-items: center; justify-content: space-between; margin: 18px 0 8px; }
        .apx-link { padding: 0; border: 0; background: none; color: #fb923c; font-size: 12.5px; font-weight: 700; cursor: pointer; }
        .apx-link:hover { text-decoration: underline; }
        .apx-parts { display: flex; flex-direction: column; gap: 8px; }
        .apx-part { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border: 1px solid #262a30; border-radius: 12px; background: #171a1f; color: inherit; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
        .apx-part:hover { border-color: #3b4149; }
        .apx-part.on { border-color: rgba(249,115,22,.6); background: rgba(249,115,22,.07); }
        .apx-check { display: grid; place-items: center; width: 22px; height: 22px; flex-shrink: 0; border: 2px solid #3b4149; border-radius: 7px; color: #fff; font-size: 13px; }
        .apx-part.on .apx-check { border-color: #f97316; background: #f97316; }
        .apx-part-main { display: flex; flex-direction: column; gap: 5px; flex: 1; min-width: 0; }
        .apx-part-name { color: #f3f4f6; font-size: 14.5px; font-weight: 700; }
        .apx-part-name em { color: #fb923c; font-style: normal; }
        .apx-part-sub { display: flex; flex-wrap: wrap; gap: 6px; }
        .apx-tag { padding: 1px 8px; border-radius: 6px; background: #23272d; color: #9ca3af; font-size: 11px; font-weight: 700; }
        .apx-tag.ok { background: rgba(34,197,94,.14); color: #4ade80; } .apx-tag.bad { background: rgba(239,68,68,.14); color: #f87171; } .apx-tag.blue { background: rgba(59,130,246,.14); color: #93c5fd; }
        .apx-part-score { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; }
        .apx-part-score b { color: #f9fafb; font-size: 17px; font-weight: 800; }
        .apx-part-score small { font-size: 11.5px; font-weight: 700; }
        .apx-part-score small.ok { color: #4ade80; } .apx-part-score small.bad { color: #f87171; }
        .apx-empty { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border: 1px dashed #3b4149; border-radius: 12px; color: #9ca3af; font-size: 13px; }
        .apx-empty svg { color: #f59e0b; flex-shrink: 0; }
        .apx-empty b { color: #e5e7eb; }
        .apx-hint { margin: 8px 0 16px; color: #6b7280; font-size: 12px; }
        .apx-textarea { display: block; width: 100%; margin-top: 8px; padding: 10px 12px; border: 1px solid #2f343b; border-radius: 10px; background: #0d0f12; color: #e5e7eb; font-family: inherit; font-size: 13.5px; line-height: 1.5; resize: vertical; outline: none; transition: border-color .15s, box-shadow .15s; }
        .apx-textarea::placeholder { color: #6b7280; }
        .apx-textarea:focus { border-color: #f97316; box-shadow: 0 0 0 3px rgba(249,115,22,.15); }
        .apx-count { margin-top: 4px; color: #6b7280; font-size: 11px; text-align: right; }
        .apx-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; padding: 14px 22px; border-top: 1px solid #23262b; background: #0f1114; }
        .apx-foot-right { display: flex; gap: 10px; }
        .apx-btn { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 18px; border: 1px solid transparent; border-radius: 10px; font-size: 14px; font-weight: 700; cursor: pointer; transition: background .15s, border-color .15s, opacity .15s; }
        .apx-btn:disabled { opacity: .5; cursor: not-allowed; }
        .apx-btn.ghost { border-color: #2f343b; background: transparent; color: #d1d5db; }
        .apx-btn.ghost:hover:not(:disabled) { background: #1a1d22; }
        .apx-btn.reject { border-color: rgba(239,68,68,.45); background: rgba(239,68,68,.08); color: #f87171; }
        .apx-btn.reject:hover:not(:disabled) { background: rgba(239,68,68,.16); }
        .apx-btn.approve { background: linear-gradient(135deg, #ff9a3c, #f97316); color: #fff; box-shadow: 0 6px 16px rgba(249,115,22,.28); }
        .apx-btn.approve:hover:not(:disabled) { background: linear-gradient(135deg, #f97316, #ea580c); }

        /* Admin grading */
        .part-head-right { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .srx-edit-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 1px solid #fdba74; border-radius: 8px; background: #fff7ed; color: #c2410c; font-size: 12.5px; font-weight: 700; cursor: pointer; transition: background .15s, border-color .15s; }
        .srx-edit-btn:hover { background: #ffedd5; border-color: #f97316; }
        .srx-graded { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: -4px 0 12px; padding: 7px 12px; border-radius: 8px; background: #eff6ff; color: #1e40af; font-size: 12px; font-weight: 600; }
        .srx-graded span { color: #3b5b9a; font-weight: 500; }
        .srx-grade { margin: 0 0 14px; padding: 14px 16px; border: 1px solid #fed7aa; border-radius: 12px; background: #fffaf5; }
        .srx-grade-row { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 12px; }
        .srx-grade label { display: flex; flex-direction: column; gap: 5px; margin: 0; }
        .srx-grade label > span { color: #6b7280; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
        .srx-grade input { height: 38px; padding: 0 12px; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; color: #111827; font-size: 15px; font-weight: 700; outline: none; transition: border-color .15s, box-shadow .15s; }
        .srx-grade input:focus { border-color: #f97316; box-shadow: 0 0 0 3px rgba(249,115,22,.15); }
        .srx-grade-row input { width: 110px; }
        .srx-grade-of { padding-bottom: 8px; color: #9ca3af; font-size: 20px; font-weight: 300; }
        .srx-grade-pct { padding-bottom: 9px; color: #4b5563; font-size: 13px; }
        .srx-grade-pct b { color: #111827; font-size: 15px; }
        .srx-grade-pct em { font-style: normal; font-weight: 800; }
        .srx-grade-pct em.ok { color: #15803d; } .srx-grade-pct em.bad { color: #b91c1c; }
        .srx-grade-ai { height: 38px; margin-left: auto; padding: 0 14px; border: 1px solid #d8b4fe; border-radius: 8px; background: #faf5ff; color: #7e22ce; font-size: 13px; font-weight: 700; cursor: pointer; }
        .srx-grade-ai:hover { background: #f3e8ff; }
        .srx-grade-note { margin-top: 12px !important; }
        .srx-grade-note input { width: 100%; font-size: 13.5px; font-weight: 500; }
        .srx-grade-err { display: flex; align-items: center; gap: 6px; margin-top: 10px; color: #b91c1c; font-size: 12.5px; font-weight: 600; }
        .srx-grade-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
        .srx-grade-btn { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 16px; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; color: #374151; font-size: 13.5px; font-weight: 700; cursor: pointer; }
        .srx-grade-btn:disabled { opacity: .6; cursor: not-allowed; }
        .srx-grade-btn.primary { border-color: transparent; background: linear-gradient(135deg, #ff9a3c, #f97316); color: #fff; box-shadow: 0 4px 12px rgba(249,115,22,.25); }
        /* The app's global section padding must not leak into the sheet */
        .srx-sheet section { padding: 0 !important; }
        .srx-sheet .srx-parts { padding-bottom: 0 !important; }
        .srx-bar-title svg { color: #f97316; }
        .srx-bar-title span { color: #9ca3af; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .srx-body { background: #16181c !important; padding: 28px 20px 36px !important; }
        .srx-sheet { max-width: 1080px; margin: 0 auto; background: #fff; color: #1f2328; border-radius: 6px; overflow: hidden; box-shadow: 0 18px 50px rgba(0,0,0,.45); font-family: 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif; }
        .srx-top { display: flex; align-items: stretch; justify-content: space-between; background: #fff; }
        .srx-brand { display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 18px 24px; }
        .srx-brand img { height: 40px; width: auto; align-self: flex-start; }
        .srx-brand span { color: #1f2328; font-size: 11px; font-weight: 600; }
        .srx-brand-name { font-size: 24px; font-weight: 800; color: #f97316; }
        .srx-title { display: flex; align-items: center; gap: 14px; min-width: 0; padding: 18px 28px 18px 82px; background: linear-gradient(100deg, #ff9a3c 0%, #f97316 40%, #c2410c 72%, #6d28d9 100%); clip-path: polygon(54px 0, 100% 0, 100% 100%, 0 100%); color: #fff; }
        .srx-title-icon { font-size: 34px; opacity: .95; flex-shrink: 0; }
        .srx-title h1 { margin: 0; font-size: 23px; font-weight: 800; color: #fff; letter-spacing: .2px; }
        .srx-title p { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-size: 12px; opacity: .95; }
        .srx-profile { display: flex; align-items: center; gap: 18px; margin: 16px 22px 0; padding: 16px 18px; border: 1px solid #e5e7eb; border-radius: 14px; background: #fff; box-shadow: 0 2px 8px rgba(17,24,39,.05); }
        .srx-avatar { display: grid; place-items: center; width: 70px; height: 70px; flex: 0 0 70px; border: 3px solid #fdba74; border-radius: 50%; background: #fff7ed; color: #f97316; font-size: 24px; font-weight: 800; }
        .srx-profile-main { flex: 1 1 auto; min-width: 0; padding-right: 16px; border-right: 1px solid #e5e7eb; }
        .srx-profile-main h3 { margin: 0 0 6px; font-size: 20px; font-weight: 800; color: #111827; }
        .srx-profile p { display: flex; align-items: center; gap: 7px; margin: 0; color: #374151; font-size: 12.5px; }
        .srx-profile p + p { margin-top: 4px; }
        .srx-profile p svg { color: #f97316; flex-shrink: 0; }
        .srx-profile p b { color: #111827; font-weight: 700; }
        .srx-profile-meta { flex: 1 1 auto; min-width: 0; }
        .srx-status { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; min-width: 180px; padding: 12px 16px; border: 1.5px solid; border-radius: 12px; }
        .srx-status > svg { font-size: 28px; flex-shrink: 0; }
        .srx-status strong { display: block; font-size: 18px; font-weight: 800; line-height: 1.15; }
        .srx-status small { display: block; margin-top: 2px; color: #4b5563; font-size: 11.5px; }
        .srx-status.ok { border-color: #86efac; background: #f0fdf4; color: #15803d; }
        .srx-status.bad { border-color: #fca5a5; background: #fef2f2; color: #b91c1c; }
        .srx-status.warn { border-color: #fcd34d; background: #fffbeb; color: #b45309; }
        .srx-status.muted { border-color: #d1d5db; background: #f9fafb; color: #4b5563; }
        .srx-note { display: flex; gap: 12px; margin: 14px 22px 0; padding: 12px 16px; border: 1px solid #fcd34d; border-left: 4px solid #f59e0b; border-radius: 10px; background: #fffbeb; color: #78350f; font-size: 13px; line-height: 1.55; }
        .srx-note > svg { flex-shrink: 0; margin-top: 3px; color: #d97706; font-size: 16px; }
        .srx-note b { color: #92400e; }
        .srx-parts { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin: 16px 22px 0; }
        .srx-part { position: relative; padding: 14px 16px 16px; border: 1px solid #e5e7eb; border-top: 4px solid #d1d5db; border-radius: 12px; background: #fff; box-shadow: 0 2px 8px rgba(17,24,39,.04); }
        .srx-part.ok { border-top-color: #22c55e; }
        .srx-part.bad { border-top-color: #ef4444; }
        .srx-part.none { border-top-color: #f59e0b; background: #fffdf7; }
        .srx-part.overall { border-top-color: #f97316; background: linear-gradient(135deg, #fff7ed, #fff); }
        .srx-part-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .srx-part-kicker { color: #f97316; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
        .srx-part-name { margin: 2px 0 10px; color: #111827; font-size: 17px; font-weight: 800; }
        .srx-part-marks { display: flex; align-items: baseline; gap: 6px; color: #6b7280; font-size: 12.5px; }
        .srx-part-marks b { color: #111827; font-size: 28px; font-weight: 800; line-height: 1; }
        .srx-track { position: relative; height: 8px; margin: 10px 0 8px; border-radius: 99px; background: #f1f2f4; overflow: visible; }
        .srx-track i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #f97316, #fb923c); }
        .srx-part.ok .srx-track i { background: linear-gradient(90deg, #16a34a, #22c55e); }
        .srx-part.bad .srx-track i { background: linear-gradient(90deg, #dc2626, #f87171); }
        .srx-track em { position: absolute; top: -3px; width: 2px; height: 14px; background: #374151; border-radius: 2px; }
        .srx-part-foot { color: #6b7280; font-size: 12px; }
        .srx-part-foot b { color: #111827; }
        .srx-part-empty { padding: 10px 0 2px; color: #92400e; font-size: 13px; font-weight: 600; }
        .srx-flags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        .srx-flags span { padding: 2px 8px; border-radius: 6px; background: #fff7ed; color: #9a3412; font-size: 11px; font-weight: 600; }
        .srx-flags span.bad { background: #fee2e2; color: #991b1b; }
        .srx-chip { padding: 2px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
        .srx-chip.ok { background: #dcfce7; color: #166534; }
        .srx-chip.bad { background: #fee2e2; color: #991b1b; }
        .srx-chip.none { background: #fef3c7; color: #92400e; }
        .srx-empty { display: flex; align-items: center; gap: 12px; padding: 16px 18px; border: 1px dashed #e5e7eb; border-radius: 10px; background: #fafafa; color: #6b7280; font-size: 13px; }
        .srx-empty > svg { color: #f59e0b; font-size: 18px; flex-shrink: 0; }
        .srx-empty b { display: block; color: #374151; }
        .srx-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 22px 22px 0; padding: 12px 0 16px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 11px; }
        .srx-foot-partner { display: flex; align-items: center; gap: 6px; }
        .srx-foot-partner img { height: 22px; width: auto; }
        /* Existing sections, re-dressed for the white sheet */
        .srx-sheet .part-sections { margin: 18px 22px 0; }
        .srx-sheet .info-card, .srx-sheet .rounds-card, .srx-sheet .recordings-card { margin: 0 0 18px; padding: 18px; border: 1px solid #e5e7eb; border-radius: 12px; background: #fff; box-shadow: 0 2px 8px rgba(17,24,39,.04); color: #1f2328; }
        .srx-sheet .recordings-card { margin: 18px 22px 0; }
        .srx-sheet .section-title { margin-bottom: 14px; padding: 0 0 10px 12px; border-bottom: 1px solid #f1f2f4; border-left: 4px solid #f97316; color: #111827; font-size: 16px; font-weight: 800; }
        .srx-sheet .section-title svg, .srx-sheet .section-title .me-2 { color: #f97316; }
        .srx-sheet .part-sub { color: #6b7280; }
        .srx-sheet .part-score.ok { background: #dcfce7; color: #166534; border-color: #86efac; }
        .srx-sheet .part-score.bad { background: #fee2e2; color: #991b1b; border-color: #fca5a5; }
        .srx-sheet .part-score.none { background: #fef3c7; color: #92400e; border-color: #fcd34d; }
        .srx-sheet .q-marks { background: #f3f4f6; border-color: #e5e7eb; color: #4b5563; }
        .srx-sheet .q-marks.ok { background: #dcfce7; border-color: #86efac; color: #166534; }
        .srx-sheet .q-marks.bad { background: #fee2e2; border-color: #fca5a5; color: #991b1b; }
        .srx-sheet .video-item { background: #f9fafb; border: 1px solid #e5e7eb; }
        .srx-sheet .video-round { color: #111827; }
        .srx-actions { display: flex; align-items: center; justify-content: space-between; padding: 12px 20px !important; background: #0d0f12 !important; border-top: 1px solid #23262b !important; }
        .srx-actions-left { display: flex; gap: 10px; }
        .srx-btn { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 18px; border: 1px solid #2f343b; border-radius: 10px; background: #1a1d22; color: #e5e7eb; font-size: 14px; font-weight: 700; cursor: pointer; transition: background .15s, border-color .15s; }
        .srx-btn:hover:not(:disabled) { background: #23272d; border-color: #3b4149; }
        .srx-btn:disabled { opacity: .6; cursor: not-allowed; }
        .srx-btn.primary { border-color: transparent; background: linear-gradient(135deg, #ff9a3c, #f97316); color: #fff; box-shadow: 0 6px 16px rgba(249,115,22,.28); }
        .srx-btn.primary:hover:not(:disabled) { background: linear-gradient(135deg, #f97316, #ea580c); }
        .srx-btn.ghost { background: transparent; }
        @media (max-width: 860px) {
          .srx-top { flex-direction: column; }
          .srx-title { clip-path: none; padding: 16px 22px; }
          .srx-profile { flex-wrap: wrap; }
          .srx-profile-main { border-right: 0; padding-right: 0; }
          .srx-status { width: 100%; }
        }
        /* Details view: one section per part, in part order */
        .part-sections { display: flex; flex-direction: column; }
        .part-sections > * { margin-bottom: 20px; }
        .part-head { display: flex !important; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
        .part-head > span:first-child { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; }
        .part-sub { margin-left: 10px; color: #8a8a8a; font-size: 12.5px; font-weight: 400; }
        .part-score { display: inline-flex; align-items: center; gap: 4px; padding: 4px 12px; border-radius: 99px; font-size: 12px; font-weight: 600; white-space: nowrap; }
        .part-score b { font-weight: 800; }
        .part-score.ok { background: rgba(34,197,94,.12); color: #4ade80; border: 1px solid rgba(34,197,94,.3); }
        .part-score.bad { background: rgba(239,68,68,.12); color: #f87171; border: 1px solid rgba(239,68,68,.3); }
        .part-score.none { background: #1a1a1a; color: #9ca3af; border: 1px solid #2c2c2c; }
        .q-marks { padding: 1px 9px; border-radius: 6px; background: #1a1a1a; border: 1px solid #2c2c2c; color: #9ca3af; font-size: 11px; font-weight: 700; white-space: nowrap; }
        .q-marks.ok { background: rgba(40,167,69,.15); border-color: #28a74566; color: #4ade80; }
        .q-marks.bad { background: rgba(220,53,69,.12); border-color: #dc354566; color: #f87171; }
        .arx-count { display: inline-block; min-width: 22px; margin-left: 6px; padding: 1px 8px; border-radius: 99px; background: rgba(251,95,103,.14); color: #fb5f67; font-size: .75rem; font-weight: 700; text-align: center; vertical-align: middle; }
        .arx > .aui-stats:first-child { margin-top: 0; }
        .arx-bulk { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; padding: 0.55rem 0.85rem; border-bottom: 1px solid #25282b; background: rgba(255,122,0,0.07); color: #d1d5db; font-size: 0.8rem; }
        .arx-bulk b { color: #ffb15e; }
        .arx-bulk > div { display: flex; gap: 8px; }
        .arx-alert { margin: 0.85rem !important; }
        .arx-check { width: 15px; height: 15px; accent-color: #ff7a00; color-scheme: dark; cursor: pointer; vertical-align: middle; }
        .arx .aui-table tbody tr.is-selected { background: rgba(255,122,0,0.05); }
        .arx-flag { margin-left: 8px; vertical-align: 1px; }
        .arx-rounds { display: flex; flex-wrap: wrap; gap: 6px; }
        .arx-rounds em { margin-left: 2px; font-style: normal; font-weight: 600; opacity: 0.8; }
        .arx-actions { display: inline-flex; gap: 6px; }
      `}</style>

      {/* Professional Details Modal */}
      <Modal show={showDetailsModal} onHide={() => { setShowDetailsModal(false); setDetailedAnswers([]); setCodeSubmissions([]); }} fullscreen className="professional-modal">
        <Modal.Header closeButton className="srx-bar">
          <Modal.Title className="srx-bar-title">
            <FaUserGraduate /> Student result
            {selectedResult && <span>· {selectedResult.student.name} · {selectedResult.exam.title}</span>}
          </Modal.Title>
          {/* Actions live in the top bar (no bottom footer) */}
          <div className="srx-bar-actions">
            <button type="button" className="srx-btn" onClick={handleRescore} disabled={rescoring} title="Mark the Aptitude answers again against the current answer key">
              {rescoring ? <Spinner size="sm" animation="border" /> : <FaRedoAlt />}
              {rescoring ? 'Re-scoring…' : 'Re-score'}
            </button>
            <button type="button" className="srx-btn primary icon" onClick={handleDownloadReport} disabled={answersLoading} title="Download report (print / save as PDF)" aria-label="Download report">
              <FaDownload />
            </button>
          </div>
        </Modal.Header>
        <Modal.Body className="modal-body-custom srx-body">
          {selectedResult && (
            <div className="srx-sheet">
              {/* Banner — same as the Student Performance Report */}
              <header className="srx-top">
                <div className="srx-brand">
                  {brandLogo}
                  {brandIsEklav && <span>AI-Powered Learning &amp; Placement Platform</span>}
                </div>
                <div className="srx-title">
                  <FaFileAlt className="srx-title-icon" />
                  <div>
                    <h1>Student Assessment Report</h1>
                    <p><FaCalendarAlt /> {selectedResult.exam.title}</p>
                  </div>
                </div>
              </header>

              {/* Student profile + overall result */}
              <section className="srx-profile">
                <div className="srx-avatar">{initialsOf(selectedResult.student.name || '?')}</div>
                <div className="srx-profile-main">
                  <h3>{selectedResult.student.name || 'Unknown student'}</h3>
                  <p><FaEnvelope /> {selectedResult.student.email || '—'}</p>
                  <p><FaBookOpen /> {selectedResult.exam.title}</p>
                </div>
                <div className="srx-profile-meta">
                  <p><FaCalendarAlt /> <b>Started:</b> {formatDate(selectedResult.createdAt)}</p>
                  <p><FaClock /> <b>Last activity:</b> {formatDate(selectedResult.updatedAt)}</p>
                  <p><FaListUl /> <b>Format:</b> {detailOrder.length > 1 ? `${detailOrder.length} parts · one sitting` : `${detailParts.length || 1} round`}</p>
                </div>
                {overall && (
                  <div className={`srx-status ${overall.tone}`}>
                    <overall.icon />
                    <div><strong>{overall.label}</strong><small>{overall.sub}</small></div>
                  </div>
                )}
              </section>

              {/* Parts that were submitted but have no saved score */}
              {unscoredParts.length > 0 && (
                <div className="srx-note">
                  <FaExclamationTriangle />
                  <div>
                    <b>{unscoredParts.map(partLabel).join(' and ')} {unscoredParts.length > 1 ? 'have' : 'has'} no saved score.</b>
                    {' '}This attempt was submitted while a scoring problem (now fixed) stopped results from being saved.
                    Use <b>Give score</b> on a part to mark it by hand (e.g. from its code or AI evaluation), or let the student retake the exam.
                  </div>
                </div>
              )}

              {/* One tile per part: marks, progress, pass / fail */}
              {detailParts.length > 0 && (
                <section className="srx-parts">
                  {detailParts.map((t) => {
                    const r: any = partResult(t);
                    const pct = r ? Math.max(0, Math.min(100, Number(r.percentage) || 0)) : 0;
                    const tone = r ? (r.passed ? 'ok' : 'bad') : 'none';
                    return (
                      <div key={t} className={`srx-part ${tone}`}>
                        <div className="srx-part-top">
                          <span className="srx-part-kicker">{partKicker(t)}</span>
                          <span className={`srx-chip ${tone}`}>
                            {r ? (r.passed ? 'Passed' : 'Failed') : partSubmitted(t) ? 'Not scored' : 'Not submitted'}
                          </span>
                        </div>
                        <div className="srx-part-name">{partName(t)}</div>
                        {r ? (
                          <>
                            <div className="srx-part-marks"><b>{r.score}</b><span>/ {r.total} marks</span></div>
                            <div className="srx-track"><i style={{ width: `${pct}%` }} /><em style={{ left: `${passMarkOf(t)}%` }} title={`Pass mark ${passMarkOf(t)}%`} /></div>
                            <div className="srx-part-foot"><b>{pct.toFixed(1)}%</b> · pass mark {passMarkOf(t)}%</div>
                            {(r.tabSwitchViolationCount > 0 || r.violationAutoSubmit || r.faceViolationCount > 0) && (
                              <div className="srx-flags">
                                {r.tabSwitchViolationCount > 0 && <span>Tab switches: {r.tabSwitchViolationCount}</span>}
                                {r.violationAutoSubmit && <span className="bad">Auto-submitted</span>}
                                {r.faceViolationCount > 0 && <span title={`Eye ${r.eyeViolationCount || 0} · Head ${r.headViolationCount || 0} · Mask ${r.maskViolationCount || 0} · No face ${r.noFaceViolationCount || 0}`}>Face/gaze flags: {r.faceViolationCount}</span>}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="srx-part-empty">
                            {partSubmitted(t) ? 'Submitted — score not saved' : 'Not submitted yet'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {detailParts.filter(t => partResult(t)).length > 1 && (
                    <div className={`srx-part overall ${selectedResult.resultStatus === 'passed' ? 'ok' : 'bad'}`}>
                      <div className="srx-part-top"><span className="srx-part-kicker">Overall</span></div>
                      <div className="srx-part-name">All parts</div>
                      <div className="srx-part-marks"><b>{selectedResult.totalScore}</b><span>marks</span></div>
                      <div className="srx-track"><i style={{ width: `${Math.max(0, Math.min(100, Number(selectedResult.finalPercentage) || 0))}%` }} /></div>
                      <div className="srx-part-foot"><b>{Number(selectedResult.finalPercentage || 0).toFixed(1)}%</b> overall</div>
                    </div>
                  )}
                </section>
              )}

              {/* Video Recordings — moved up, compact layout */}
              {selectedResult.recordings && Object.keys(selectedResult.recordings).length > 0 && (
                <div className="recordings-card">
                  <h5 className="section-title">
                    <FaVideo className="me-2" /> Session Recordings
                  </h5>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                    {Object.entries(selectedResult.recordings)
                      .filter(([round]) => !filterRoundType || round === filterRoundType)
                      .map(([round, recording]: [string, any]) => (
                      recording?.videoUrl && (
                        <div key={round} className="video-item">
                          <div className="video-header">
                            <span className="video-round">{round.toUpperCase()} Recording</span>
                            <a href={recording.videoUrl} target="_blank" rel="noopener noreferrer" className="video-link">
                              <FaExternalLinkAlt /> Open in new tab
                            </a>
                          </div>
                          <video controls className="video-player">
                            <source src={recording.videoUrl} type="video/webm" />
                            <source src={recording.videoUrl} type="video/mp4" />
                            Your browser does not support the video tag.
                          </video>
                        </div>
                      )
                    ))}
                  </div>
                </div>
              )}

              {/* One section per part (answers + corrections + marks), in the exam's part order */}
              <div className="part-sections">

              {/* Code Submission */}
              {((!filterRoundType || filterRoundType === 'coding') && partSubmitted('coding')) && (
                <div className="rounds-card" style={{ order: partIndex('coding') }}>
                  <h5 className="section-title part-head">
                    <span><span className="me-2">⌨️</span> {partLabel('coding')} — Code &amp; test results</span>
                    <span className="part-head-right"><PartScore t="coding" /><EditScoreButton t="coding" /></span>
                  </h5>
                  {gradedNote('coding')}
                  {scoreEditorFor('coding')}
                  {answersLoading ? (
                    <div className="srx-empty"><Spinner animation="border" size="sm" style={{ color: '#f97316' }} /><div><b>Loading code…</b></div></div>
                  ) : codeSubmissions.length === 0 ? (
                    <div className="srx-empty"><FaExclamationTriangle /><div><b>No code saved for this part</b><span>The code can't be shown or marked — see the note above.</span></div></div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                      {codeSubmissions.map((sub: any) => (
                        <div key={sub._id} style={{ background: '#080808', border: '1px solid #1e1e1e', borderRadius: 12, overflow: 'hidden' }}>
                          {/* Header */}
                          <div style={{ padding: '12px 16px', borderBottom: '1px solid #1e1e1e', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.9rem' }}>{sub.challengeId?.title || 'Code Challenge'}</span>
                              <span style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a', borderRadius: 20, padding: '2px 9px', fontSize: '0.7rem', fontWeight: 600 }}>{sub.language?.toUpperCase()}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ color: sub.testsPassed === sub.testsTotal ? '#22c55e' : '#f97316', fontWeight: 700, fontSize: '0.82rem' }}>
                                {sub.testsPassed}/{sub.testsTotal} tests passed
                              </span>
                              <span style={{ background: sub.testsPassed > 0 ? 'rgba(249,115,22,0.12)' : 'rgba(239,68,68,0.12)', color: sub.testsPassed > 0 ? '#f97316' : '#ef4444', border: `1px solid ${sub.testsPassed > 0 ? '#f9731644' : '#ef444444'}`, borderRadius: 20, padding: '2px 10px', fontSize: '0.72rem', fontWeight: 700 }}>
                                {sub.testsPassed === sub.testsTotal && sub.testsTotal > 0 ? '✓ All Passed' : sub.testsPassed > 0 ? `${sub.testsPassed} Partial` : '✗ Failed'}
                              </span>
                            </div>
                          </div>

                          {/* Code block */}
                          <div style={{ position: 'relative' }}>
                            <div style={{ position: 'absolute', top: 8, right: 10, zIndex: 1, display: 'flex', gap: 6 }}>
                              <span style={{ color: '#555', fontSize: '0.68rem', padding: '2px 8px', background: '#111', borderRadius: 4 }}>{sub.language}</span>
                              <button onClick={() => navigator.clipboard.writeText(sub.code || '')} style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#888', padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem', cursor: 'pointer' }}>Copy</button>
                            </div>
                            <pre style={{ margin: 0, padding: '14px 16px', overflowX: 'auto', fontSize: '0.78rem', lineHeight: 1.6, color: '#e2e8f0', background: '#050505', maxHeight: 280, overflowY: 'auto' }}>
                              <code>{sub.code || '(no code submitted)'}</code>
                            </pre>
                          </div>

                          {/* Test case results */}
                          {sub.results?.length > 0 && (
                            <div style={{ padding: '12px 16px', borderTop: '1px solid #1e1e1e' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#666', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Test Cases</div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                {sub.results.map((t: any, i: number) => (
                                  <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 8, padding: '7px 12px', borderRadius: 7, background: t.passed ? 'rgba(34,197,94,0.05)' : 'rgba(239,68,68,0.05)', border: `1px solid ${t.passed ? '#22c55e22' : '#ef444422'}`, fontSize: '0.73rem' }}>
                                    <span style={{ color: '#666' }}>In: <code style={{ color: '#bbb' }}>{t.input?.replace(/\n/g, '↵')}</code></span>
                                    <span style={{ color: '#666' }}>Expected: <code style={{ color: '#bbb' }}>{t.expectedOutput || '—'}</code></span>
                                    <span style={{ color: '#666' }}>Got: <code style={{ color: t.passed ? '#22c55e' : '#ef4444' }}>{t.actualOutput || '—'}</code></span>
                                    <span style={{ fontWeight: 700, color: t.passed ? '#22c55e' : '#ef4444', textAlign: 'right' }}>{t.passed ? '✓' : '✗'}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* AI Evaluation */}
                          <div style={{ padding: '12px 16px', borderTop: '1px solid #1e1e1e' }}>
                            {sub.aiEvaluation ? (
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                                  <span style={{ fontWeight: 700, color: '#a855f7', fontSize: '0.85rem' }}>🤖 AI Evaluation</span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ background: 'rgba(168,85,247,0.12)', color: '#a855f7', border: '1px solid rgba(168,85,247,0.3)', borderRadius: 20, padding: '2px 12px', fontSize: '0.76rem', fontWeight: 700 }}>Score: {sub.aiEvaluation.score}/100</span>
                                    <span style={{ background: sub.aiEvaluation.rating === 'Excellent' ? 'rgba(34,197,94,0.12)' : sub.aiEvaluation.rating === 'Good' ? 'rgba(59,130,246,0.12)' : sub.aiEvaluation.rating === 'Fair' ? 'rgba(234,179,8,0.12)' : 'rgba(239,68,68,0.12)', color: sub.aiEvaluation.rating === 'Excellent' ? '#22c55e' : sub.aiEvaluation.rating === 'Good' ? '#3b82f6' : sub.aiEvaluation.rating === 'Fair' ? '#eab308' : '#ef4444', borderRadius: 20, padding: '2px 12px', fontSize: '0.76rem', fontWeight: 700 }}>{sub.aiEvaluation.rating}</span>
                                    <button onClick={async () => { setAiEvaluating(sub._id); try { const r = await axios.post(`${baseURL}/api/assessment/admin/ai-evaluate-code/${sub._id}`, {}, { headers: { Authorization: `Bearer ${token}` } }); if (r.data.success) setCodeSubmissions(prev => prev.map(s => s._id === sub._id ? { ...s, aiEvaluation: r.data.evaluation } : s)); } catch {} setAiEvaluating(null); }} disabled={!!aiEvaluating} style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)', color: '#a855f7', padding: '3px 10px', borderRadius: 6, fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer' }}>
                                      {aiEvaluating === sub._id ? '⏳' : '🔄'} Re-evaluate
                                    </button>
                                  </div>
                                </div>
                                <p style={{ color: '#bbb', fontSize: '0.82rem', lineHeight: 1.6, marginBottom: 10 }}>{sub.aiEvaluation.summary}</p>
                                <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                                  {sub.aiEvaluation.codeQuality && <span style={{ background: '#111', color: '#777', border: '1px solid #222', borderRadius: 20, padding: '2px 9px', fontSize: '0.7rem' }}>Quality: {sub.aiEvaluation.codeQuality}</span>}
                                  {sub.aiEvaluation.timeComplexity && <span style={{ background: '#111', color: '#777', border: '1px solid #222', borderRadius: 20, padding: '2px 9px', fontSize: '0.7rem' }}>Time: {sub.aiEvaluation.timeComplexity}</span>}
                                  {sub.aiEvaluation.spaceComplexity && <span style={{ background: '#111', color: '#777', border: '1px solid #222', borderRadius: 20, padding: '2px 9px', fontSize: '0.7rem' }}>Space: {sub.aiEvaluation.spaceComplexity}</span>}
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                  <div style={{ background: 'rgba(34,197,94,0.05)', border: '1px solid #22c55e22', borderRadius: 8, padding: '10px 12px' }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#22c55e', marginBottom: 5 }}>✓ Strengths</div>
                                    {(sub.aiEvaluation.strengths || []).map((s: string, i: number) => <div key={i} style={{ color: '#999', fontSize: '0.76rem', marginBottom: 2 }}>• {s}</div>)}
                                  </div>
                                  <div style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid #ef444422', borderRadius: 8, padding: '10px 12px' }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ef4444', marginBottom: 5 }}>↑ Improvements</div>
                                    {(sub.aiEvaluation.improvements || []).map((s: string, i: number) => <div key={i} style={{ color: '#999', fontSize: '0.76rem', marginBottom: 2 }}>• {s}</div>)}
                                  </div>
                                </div>
                                <div style={{ marginTop: 6, fontSize: '0.67rem', color: '#444' }}>Evaluated by {sub.aiEvaluation.model} · {sub.aiEvaluation.evaluatedAt ? new Date(sub.aiEvaluation.evaluatedAt).toLocaleString() : ''}</div>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ color: '#555', fontSize: '0.82rem' }}>No AI evaluation yet</span>
                                <button
                                  onClick={async () => { setAiEvaluating(sub._id); try { const r = await axios.post(`${baseURL}/api/assessment/admin/ai-evaluate-code/${sub._id}`, {}, { headers: { Authorization: `Bearer ${token}` } }); if (r.data.success) setCodeSubmissions(prev => prev.map(s => s._id === sub._id ? { ...s, aiEvaluation: r.data.evaluation } : s)); } catch {} setAiEvaluating(null); }}
                                  disabled={!!aiEvaluating}
                                  style={{ background: 'linear-gradient(135deg, #a855f7, #7c3aed)', border: 'none', color: '#fff', padding: '8px 20px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 700, cursor: aiEvaluating ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, opacity: aiEvaluating ? 0.7 : 1 }}
                                >
                                  {aiEvaluating === sub._id ? '⏳ Evaluating...' : '🤖 AI Evaluate Code'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Student Answers — MCQ (Aptitude part) */}
              {(!filterRoundType || filterRoundType === 'mcq') && (partSubmitted('mcq') || detailOrder.includes('mcq') || detailedAnswers.length > 0) && <div className="info-card" style={{ marginBottom: '20px', order: partIndex('mcq') }}>
                <h5 className="section-title part-head">
                  <span>
                    <FaBookOpen className="me-2" /> {partLabel('mcq')} — Answers
                    {!answersLoading && detailedAnswers.length > 0 && (
                      <small className="part-sub">
                        {detailedAnswers.filter(a => a.isCorrect === true).length} / {detailedAnswers.length} correct
                      </small>
                    )}
                  </span>
                  <span className="part-head-right"><PartScore t="mcq" /><EditScoreButton t="mcq" /></span>
                </h5>
                {gradedNote('mcq')}
                {scoreEditorFor('mcq')}

                {answersLoading ? (
                  <div style={{ textAlign: 'center', padding: '24px', color: '#8a8a8a' }}>
                    <Spinner animation="border" size="sm" style={{ color: '#ff7a00' }} />
                    <span style={{ marginLeft: '10px' }}>Loading answers...</span>
                  </div>
                ) : detailedAnswers.length === 0 ? (
                  <div className="srx-empty">
                    {partSubmitted('mcq') ? <FaExclamationTriangle /> : <FaHourglassHalf />}
                    <div>
                      <b>{partSubmitted('mcq') ? 'No answers saved for this part' : 'Not submitted yet'}</b>
                      <span>{partSubmitted('mcq')
                        ? 'The answers can\'t be shown or marked — see the note above.'
                        : 'Answers appear here once the student submits this part.'}</span>
                    </div>
                  </div>
                ) : (
                  <div className="ax-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <AnswerCardStyles />
                    {detailedAnswers.map((ans, idx) => (
                      <AnswerCard key={idx} ans={ans} index={idx} marks={marksPerQuestion('mcq')} />
                    ))}
                  </div>
                )}
              </div>}

              {/* English Round Answers */}
              {(!filterRoundType || filterRoundType === 'english') && (() => {
                const engResult = (selectedResult.roundResults || []).find((r: any) => r.roundType === 'english');
                if (!engResult) return null;
                return (
                  <div className="info-card" style={{ marginBottom: '20px', order: partIndex('english') }}>
                    <h5 className="section-title">
                      <span style={{ marginRight: 8 }}>🇬🇧</span> {partLabel('english')} — Answers
                      {englishAnswers.length > 0 && (
                        <span style={{ marginLeft: 'auto', fontSize: '13px', color: '#8a8a8a', fontWeight: 400 }}>
                          {englishAnswers.filter((a: any) => a.isCorrect === true).length} / {englishAnswers.filter((a: any) => a.answerType === 'mcq').length} MCQ correct
                        </span>
                      )}
                    </h5>
                    {englishAnswers.length > 0 ? (
                      <InstituteEnglishAnswersView answers={englishAnswers} />
                    ) : (
                      <div style={{ padding: '1.5rem', textAlign: 'center' }}>
                        <p style={{ color: '#aaa', fontSize: '0.88rem', marginBottom: 10 }}>
                          Detailed answer breakdown is not available for this submission.
                        </p>
                        <div style={{ display: 'inline-flex', gap: 16, background: '#1e1e1e', padding: '10px 20px', borderRadius: 10 }}>
                          <span style={{ color: '#888', fontSize: '0.85rem' }}>Score: <strong style={{ color: '#fff' }}>{engResult.score}/{engResult.total}</strong></span>
                          <span style={{ color: '#888', fontSize: '0.85rem' }}>Percentage: <strong style={{ color: engResult.passed ? '#22c55e' : '#ef4444' }}>{engResult.percentage?.toFixed(1)}%</strong></span>
                          <span style={{ background: engResult.passed ? '#22c55e22' : '#ef444422', color: engResult.passed ? '#22c55e' : '#ef4444', padding: '2px 10px', borderRadius: 20, fontSize: '0.82rem', fontWeight: 700 }}>{engResult.passed ? 'Passed' : 'Failed'}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              </div>{/* /part-sections */}
            </div>
          )}
        </Modal.Body>
      </Modal>

      {/* Single Approve Modal */}
      <Modal show={showApproveModal} onHide={() => setShowApproveModal(false)} centered className="apx-modal" dialogClassName="apx-dialog" backdropClassName="apx-backdrop">
        {selectedResult && (() => {
          // Parts in the usual order, lettered (Part A, Part B…) when there's more than one
          const parts: any[] = [...(selectedResult.roundResults || [])]
            .sort((a: any, b: any) => REPORT_ROUND_ORDER.indexOf(a.roundType) - REPORT_ROUND_ORDER.indexOf(b.roundType));
          const multi = parts.length > 1;
          const got = parts.reduce((s, r) => s + (Number(r.score) || 0), 0);
          const outOf = parts.reduce((s, r) => s + (Number(r.total) || 0), 0);
          const pct = outOf > 0 ? (got / outOf) * 100 : 0;
          const allPassed = parts.length > 0 && parts.every(r => r.passed);
          const allSelected = parts.length > 0 && parts.every(r => selectedRoundTypes.includes(r.roundType));
          const toggle = (t: string) => setSelectedRoundTypes(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
          const n = selectedRoundTypes.length;
          return (
            <>
              {/* Header: who's being reviewed */}
              <div className="apx-head">
                <span className="apx-avatar">{initialsOf(selectedResult.student.name || '?')}</span>
                <div className="apx-who">
                  <span className="apx-kicker">Review result</span>
                  <h3>{selectedResult.student.name || 'Unknown student'}</h3>
                  <p>{selectedResult.student.email}<i>·</i><span className="apx-exam"><FaBookOpen /> {selectedResult.exam.title}</span></p>
                </div>
                <button type="button" className="apx-x" onClick={() => setShowApproveModal(false)} aria-label="Close"><FaTimesCircle /></button>
              </div>

              <div className="apx-body">
               {/* Two columns: score + feedback on the left, the parts on the right */}
               <div className="apx-col">
                {/* Overall score */}
                <div className={`apx-score ${parts.length ? (allPassed ? 'ok' : 'bad') : 'none'}`}>
                  <div>
                    <span className="apx-label">Overall score</span>
                    <div className="apx-score-num">
                      {parts.length ? <>{got}<small> / {outOf} marks</small></> : <small>No scores yet</small>}
                    </div>
                  </div>
                  {parts.length > 0 && (
                    <div className="apx-score-side">
                      <b>{pct.toFixed(1)}%</b>
                      <span className={`apx-chip ${allPassed ? 'ok' : 'bad'}`}>{allPassed ? 'Pass' : 'Fail'}</span>
                    </div>
                  )}
                  {parts.length > 0 && <div className="apx-bar"><i style={{ width: `${Math.min(100, pct)}%` }} /></div>}
                </div>

                {/* Feedback */}
                <label className="apx-label apx-fb-label" htmlFor="apx-comments">Feedback for the student <span>(optional)</span></label>
                <textarea
                  id="apx-comments"
                  className="apx-textarea"
                  rows={4}
                  maxLength={500}
                  value={approveComments}
                  onChange={(e) => setApproveComments(e.target.value)}
                  placeholder="e.g. Good attempt on the coding problem — revise the aptitude basics."
                />
                <div className="apx-count">{approveComments.length}/500</div>
               </div>

               <div className="apx-col">
                {/* Parts to approve */}
                <div className="apx-sec-head">
                  <span className="apx-label">Parts to approve</span>
                  {parts.length > 1 && (
                    <button type="button" className="apx-link" onClick={() => setSelectedRoundTypes(allSelected ? [] : parts.map(r => r.roundType))}>
                      {allSelected ? 'Clear' : 'Select all'}
                    </button>
                  )}
                </div>
                {parts.length === 0 ? (
                  <div className="apx-empty"><FaExclamationTriangle /> No part of this attempt has a score yet. Give a score from <b>View</b> first.</div>
                ) : (
                  <div className="apx-parts">
                    {parts.map((r: any, i: number) => {
                      const on = selectedRoundTypes.includes(r.roundType);
                      const p = Number(r.percentage || 0);
                      return (
                        <button type="button" key={r.roundType} className={`apx-part${on ? ' on' : ''}`} onClick={() => toggle(r.roundType)} aria-pressed={on}>
                          <span className="apx-check">{on && <FaCheckCircle />}</span>
                          <span className="apx-part-main">
                            <span className="apx-part-name">{multi ? <><em>Part {'ABCDE'[i]}</em> · </> : null}{REPORT_ROUND_LABEL[r.roundType] || r.roundType}</span>
                            <span className="apx-part-sub">
                              {r.approvalStatus === 'approved' ? <span className="apx-tag ok">Approved</span>
                                : r.approvalStatus === 'rejected' ? <span className="apx-tag bad">Rejected</span>
                                : <span className="apx-tag">Awaiting approval</span>}
                              {r.gradedBy === 'admin' && <span className="apx-tag blue">Scored by admin</span>}
                            </span>
                          </span>
                          <span className="apx-part-score">
                            <b>{r.score}/{r.total}</b>
                            <small className={r.passed ? 'ok' : 'bad'}>{p.toFixed(0)}% · {r.passed ? 'Pass' : 'Fail'}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="apx-hint">Approved parts and their scores become visible to the student.</p>
               </div>
              </div>

              {/* Actions */}
              <div className="apx-foot">
                <button type="button" className="apx-btn ghost" onClick={() => setShowApproveModal(false)} disabled={approving}>Cancel</button>
                <div className="apx-foot-right">
                  <button type="button" className="apx-btn reject" onClick={() => handleApprove('rejected')} disabled={approving}>
                    <FaTimesCircle /> Reject
                  </button>
                  <button type="button" className="apx-btn approve" onClick={() => handleApprove('approved')} disabled={approving || n === 0}>
                    {approving ? <Spinner size="sm" animation="border" /> : <FaCheckCircle />}
                    {n === 0 ? 'Approve' : `Approve ${n} part${n > 1 ? 's' : ''}`}
                  </button>
                </div>
              </div>
            </>
          );
        })()}
      </Modal>

      {/* Live Students Modal */}
      <Modal show={showLiveStudentsModal} onHide={() => setShowLiveStudentsModal(false)} size="xl" centered className="professional-modal live-students-modal">
        <Modal.Header closeButton className="modal-header-custom">
          <Modal.Title className="modal-title-custom">
            <FaUsers className="me-2" />
            Live Exam Sessions
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="modal-body-custom">
          {liveStudentsLoading ? (
            <div className="loading-state">
              <Spinner animation="border" variant="warning" />
              <p>Loading live students...</p>
            </div>
          ) : liveStudentsError ? (
            <Alert variant="danger">{liveStudentsError}</Alert>
          ) : liveStudents.length === 0 ? (
            <div className="empty-state">
              <p>No students currently taking this exam</p>
            </div>
          ) : (
            <div className="live-students-list">
              {liveStudents.map((student, idx) => {
                const joinTime = new Date(student.joinedAt);
                const isValidJoinTime = !Number.isNaN(joinTime.getTime());
                const lastSeenTime = new Date(student.lastSeenAt || student.joinedAt);
                const isValidLastSeenTime = !Number.isNaN(lastSeenTime.getTime());
                const relativeActivityTime = isValidLastSeenTime ? formatRelativeDuration(lastSeenTime) : null;
                const isJustJoined = relativeActivityTime === 'just now';
                const showStartedTime = isValidJoinTime && isValidLastSeenTime && Math.abs(lastSeenTime.getTime() - joinTime.getTime()) > 5 * 60 * 1000;

                return (
                  <div key={student.studentId || `live-student-${idx}`} className="live-student-item">
                    <div className="student-avatar-live">
                      {student.name?.charAt(0) || '?'}
                    </div>
                    <div className="student-info-live">
                      <div className="student-name-live">
                        {student.name || 'N/A'}
                        {isJustJoined && <span className="just-joined-badge">Just Joined</span>}
                      </div>
                      <div className="student-email-live">{student.email || 'N/A'}</div>
                      <div className="student-joined-live">
                        {isValidLastSeenTime
                          ? `Active ${relativeActivityTime} (${formatJoinedDateTime(lastSeenTime)})`
                          : 'Activity time not available'}
                      </div>
                      {showStartedTime && (
                        <div className="student-started-live">
                          Started at {formatJoinedDateTime(joinTime)}
                        </div>
                      )}
                    </div>
                    <div className="student-status-live">
                      <Badge bg={student.status === 'completed' ? 'secondary' : 'success'}>
                        <span className="status-dot"></span> {String(student.status || 'in-progress').toLowerCase() === 'in-progress' ? 'JOINED' : String(student.status || 'in-progress').toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="modal-footer-custom">
          <Button variant="outline-orange" onClick={() => setShowLiveStudentsModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
      <Modal show={showBulkApproveModal} onHide={() => setShowBulkApproveModal(false)} centered className="professional-modal">
        <Modal.Header closeButton className="modal-header-custom">
          <Modal.Title className="modal-title-custom">
            <FaCheckDouble className="me-2" />
            Bulk Approve Submissions
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="modal-body-custom">
          <p>You are about to approve <strong>{selectedSubmissions.length}</strong> submissions.</p>
          <Form.Group className="mt-3">
            <Form.Label className="comment-label">Comments (Optional)</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={approveComments}
              onChange={(e) => setApproveComments(e.target.value)}
              placeholder="Add comments for all selected submissions..."
              className="comment-input"
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer className="modal-footer-custom">
          <Button variant="danger" onClick={() => handleBulkApprove('rejected')} disabled={approving} className="reject-modal-btn">
            <FaTimesCircle className="me-1" /> Reject All
          </Button>
          <Button variant="success" onClick={() => handleBulkApprove('approved')} disabled={approving} className="approve-modal-btn">
            {approving ? <Spinner size="sm" className="me-1" /> : <FaCheckCircle className="me-1" />}
            Approve All
          </Button>
        </Modal.Footer>
      </Modal>

      <style>{`
        .admin-results-container {
          padding: 24px;
          background: #0a0a0a;
          min-height: 100vh;
        }

        .header-section {
          text-align: center;
          margin-bottom: 32px;
        }

        .page-title {
          color: #ffffff;
          font-size: 28px;
          font-weight: 700;
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }

        .title-icon {
          color: #ff7a00;
          font-size: 32px;
        }

        .page-subtitle {
          color: #8a8a8a;
          font-size: 14px;
        }

        .stats-wrapper {
          display: flex;
          gap: 16px;
          margin-bottom: 24px;
          flex-wrap: nowrap;
          overflow-x: auto;
        }

        .stat-card {
          flex: 1;
          min-width: 180px;
          background: #1a1a1a;
          border: 1px solid #2c2c2c;
          border-radius: 12px;
          padding: 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          transition: all 0.3s ease;
        }

        .stat-card:hover {
          border-color: #ff7a00;
          transform: translateY(-2px);
        }

        .stat-icon {
          font-size: 32px;
          color: #ff7a00;
        }

        .stat-info {
          display: flex;
          flex-direction: column;
        }

        .stat-info span {
          font-size: 12px;
          color: #8a8a8a;
        }

        .stat-info strong {
          font-size: 24px;
          font-weight: 700;
          color: #ffffff;
        }

        .filters-bar {
          background: #1a1a1a;
          border: 1px solid #2c2c2c;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 24px;
        }

        .filters-group {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          align-items: center;
        }

        .search-box {
          flex: 1;
          min-width: 200px;
          display: flex;
          align-items: center;
          background: #0a0a0a;
          border: 1px solid #2c2c2c;
          border-radius: 8px;
          padding: 8px 12px;
        }

        .search-icon {
          color: #ff7a00;
          margin-right: 8px;
        }

        .search-box input {
          flex: 1;
          background: transparent;
          border: none;
          color: #ffffff;
          outline: none;
        }

        select {
          background: #0a0a0a;
          border: 1px solid #2c2c2c;
          border-radius: 8px;
          padding: 8px 12px;
          color: #ffffff;
          cursor: pointer;
        }

        .clear-btn, .export-btn {
          background: transparent;
          border: 1px solid #ff7a00;
          border-radius: 8px;
          padding: 8px 16px;
          color: #ff7a00;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .clear-btn:hover, .export-btn:hover {
          background: #ff7a00;
          color: #000000;
        }

        .export-btn {
          background: #ff7a00;
          color: #000000;
          border: none;
        }

        .bulk-actions {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid #2c2c2c;
        }

        .bulk-approve-btn {
          background: #ff7a00;
          border: none;
          border-radius: 8px;
          padding: 8px 16px;
          color: #000000;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .table-wrapper {
          background: #1a1a1a;
          border: 1px solid #2c2c2c;
          border-radius: 12px;
          overflow-x: hidden;
        }

        .results-table {
          width: 100%;
          border-collapse: collapse;
        }

        .results-table th,
        .results-table td {
          padding: 10px 12px;
          text-align: left;
          border-bottom: 1px solid #2c2c2c;
          word-break: break-word;
        }

        .results-table th {
          background: #0d0d0d;
          color: #ff7a00;
          font-weight: 600;
          font-size: 13px;
        }

        .results-table td {
          color: #e0e0e0;
          font-size: 14px;
        }

        .results-table tr:hover {
          background: #252525;
        }

        input[type="checkbox"] {
          width: 18px;
          height: 18px;
          cursor: pointer;
          accent-color: #ff7a00;
        }

        .student-cell {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .student-avatar {
          width: 32px;
          height: 32px;
          background: linear-gradient(135deg, #ff7a00, #ff944d);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: bold;
          font-size: 14px;
        }

        .student-name {
          font-weight: 500;
          color: #ffffff;
        }

        .email-cell {
          color: #8a8a8a;
          font-size: 13px;
          word-break: break-all;
          max-width: 180px;
        }

        .rounds-badges {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .round-badge {
          background: rgba(255, 122, 0, 0.2);
          color: #ff7a00;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
        }

        .score-cell {
          font-weight: 700;
          color: #ff7a00;
        }

        .percentage-cell {
          font-weight: 700;
        }

        .action-buttons {
          display: flex;
          gap: 8px;
        }

        .view-btn, .approve-btn, .edit-approval-btn {
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.3s ease;
        }

        .view-btn {
          background: transparent;
          border: 1px solid #ff7a00;
          color: #ff7a00;
        }

        .view-btn:hover {
          background: #ff7a00;
          color: #000000;
        }

        .edit-approval-btn {
          background: transparent;
          border: 1px solid #6366f1;
          color: #6366f1;
        }

        .edit-approval-btn:hover {
          background: #6366f1;
          color: #fff;
        }

        .approve-btn {
          background: #28a745;
          border: none;
          color: white;
        }

        .approve-btn:hover {
          background: #218838;
        }

        .pagination-wrapper {
          display: flex;
          justify-content: center;
          gap: 8px;
          padding: 20px;
        }

        .pagination-wrapper button {
          background: #0a0a0a;
          border: 1px solid #2c2c2c;
          border-radius: 6px;
          padding: 6px 12px;
          color: #ffffff;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .pagination-wrapper button:hover:not(:disabled) {
          border-color: #ff7a00;
          color: #ff7a00;
        }

        .pagination-wrapper button.active {
          background: #ff7a00;
          border-color: #ff7a00;
          color: #000000;
        }

        .loading-state, .empty-state {
          text-align: center;
          padding: 60px 20px;
          color: #8a8a8a;
        }

        /* Professional Modal Styles */
        .professional-modal .modal-content {
          background: #1a1a1a;
          border: 1px solid #2c2c2c;
          border-radius: 16px;
        }

        .modal-header-custom {
          border-bottom: 1px solid #2c2c2c;
          padding: 20px 24px;
          background: #0d0d0d;
          border-radius: 16px 16px 0 0;
        }

        .modal-title-custom {
          color: #ff7a00;
          font-weight: 700;
          font-size: 20px;
          display: flex;
          align-items: center;
        }

        .modal-body-custom {
          padding: 24px;
          color: #e0e0e0;
          overflow-y: auto;
          flex: 1;
        }

        .modal-footer-custom {
          border-top: 1px solid #2c2c2c;
          padding: 16px 24px;
          background: #0d0d0d;
          border-radius: 0 0 16px 16px;
        }

        .info-card, .rounds-card, .recordings-card, .overall-card {
          background: #0a0a0a;
          border: 1px solid #2c2c2c;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 20px;
        }

        .info-card.compact {
          padding: 16px;
        }

        .section-title {
          color: #ff7a00;
          font-weight: 600;
          font-size: 16px;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 1px solid #2c2c2c;
          display: flex;
          align-items: center;
        }

        .info-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }

        .info-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 0;
          border-bottom: 1px solid #2c2c2c;
        }

        .info-label {
          font-size: 13px;
          color: #8a8a8a;
          font-weight: 500;
        }

        .info-value {
          font-size: 13px;
          color: #ffffff;
          font-weight: 600;
        }

        .rounds-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }

        .round-item {
          background: #1a1a1a;
          border: 1px solid #2c2c2c;
          border-radius: 12px;
          padding: 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          transition: all 0.3s ease;
        }

        .round-item:hover {
          border-color: #ff7a00;
          transform: translateY(-2px);
        }

        .round-icon {
          font-size: 32px;
        }

        .round-details {
          flex: 1;
        }

        .round-name {
          font-weight: 600;
          color: #ff7a00;
          margin-bottom: 4px;
        }

        .round-score {
          font-size: 12px;
          color: #8a8a8a;
          margin-bottom: 4px;
        }

        .round-percentage {
          font-size: 18px;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 8px;
        }

        .video-item {
          background: #0d0d0d;
          border: 1px solid #2c2c2c;
          border-radius: 10px;
          padding: 12px;
          width: 320px;
          flex-shrink: 0;
        }

        .video-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }

        .video-round {
          font-weight: 600;
          color: #ff7a00;
          font-size: 12px;
        }

        .video-link {
          color: #ff7a00;
          text-decoration: none;
          font-size: 11px;
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .video-link:hover {
          text-decoration: underline;
        }

        .video-player {
          width: 100%;
          height: 200px;
          border-radius: 6px;
          background: #000;
          object-fit: cover;
          display: block;
        }

        .overall-result {
          text-align: center;
          padding: 16px;
          border-radius: 12px;
          display: flex;
          justify-content: space-around;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
        }

        .overall-result.passed {
          background: rgba(40, 167, 69, 0.1);
          border: 1px solid #28a745;
        }

        .overall-result.failed {
          background: rgba(220, 53, 69, 0.1);
          border: 1px solid #dc3545;
        }

        .result-status, .result-score, .result-percentage {
          font-size: 14px;
          color: #ffffff;
        }

        .comment-label {
          color: #ff7a00;
          font-weight: 500;
          margin-bottom: 8px;
        }

        .comment-input {
          background: #0a0a0a;
          border: 1px solid #2c2c2c;
          color: #ffffff;
        }

        .comment-input:focus {
          background: #0a0a0a;
          border-color: #ff7a00;
          color: #ffffff;
          box-shadow: none;
        }

        .approve-modal-btn {
          background: #ff7a00;
          border: none;
          color: #000000;
          font-weight: 600;
        }

        .approve-modal-btn:hover {
          background: #e66a00;
        }

        .reject-modal-btn {
          background: #dc3545;
          border: none;
        }

        .close-modal-btn {
          background: #2c2c2c;
          border: none;
          color: #ffffff;
        }

        .close-modal-btn:hover {
          background: #3a3a3a;
        }

        /* Live Students Modal Styles */
        .live-students-modal .modal-dialog {
          max-width: 980px;
        }

        .live-btn {
          background: linear-gradient(135deg, #ff2e63 0%, #ff6b9d 100%);
          border: none;
          border-radius: 8px;
          padding: 8px 16px;
          color: #ffffff;
          cursor: pointer;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.3s ease;
        }

        .live-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(255, 46, 99, 0.4);
        }

        .live-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
          box-shadow: none;
        }

        .live-dot {
          width: 8px;
          height: 8px;
          background: #ff2e63;
          border-radius: 50%;
          display: inline-block;
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
          }
          50% {
            opacity: 0.7;
            transform: scale(1.2);
          }
        }

        .live-students-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .live-student-item {
          background: #0a0a0a;
          border: 1px solid #2c2c2c;
          border-radius: 12px;
          padding: 18px;
          display: flex;
          align-items: center;
          gap: 16px;
          transition: all 0.3s ease;
          animation: slideInStudent 0.5s ease-out forwards;
        }

        @keyframes slideInStudent {
          from {
            opacity: 0;
            transform: translateX(-20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .live-student-item:hover {
          border-color: #ff2e63;
          box-shadow: 0 4px 12px rgba(255, 46, 99, 0.2);
        }

        .student-avatar-live {
          width: 52px;
          height: 52px;
          background: linear-gradient(135deg, #ff2e63, #ff6b9d);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: bold;
          font-size: 18px;
          flex-shrink: 0;
        }

        .student-info-live {
          flex: 1;
        }

        .student-name-live {
          font-weight: 600;
          color: #ffffff;
          margin-bottom: 4px;
          font-size: 16px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .just-joined-badge {
          background: linear-gradient(135deg, #ff2e63, #ff6b9d);
          color: white;
          font-size: 10px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 20px;
          animation: pulse 1.5s infinite;
        }

        .student-email-live {
          font-size: 13px;
          color: #8a8a8a;
          margin-bottom: 4px;
        }

        .student-joined-live {
          font-size: 12px;
          color: #666666;
        }

        .student-started-live {
          font-size: 11px;
          color: #8a8a8a;
          margin-top: 2px;
        }

        .student-status-live {
          flex-shrink: 0;
        }

        .status-dot {
          display: inline-block;
          width: 6px;
          height: 6px;
          background: #28a745;
          border-radius: 50%;
          margin-right: 6px;
          animation: pulse 2s infinite;
        }

        @media (max-width: 768px) {
          .admin-results-container {
            padding: 16px;
          }
          
          .stats-wrapper {
            flex-wrap: wrap;
          }
          
          .stat-card {
            min-width: calc(50% - 8px);
          }
          
          .filters-group {
            flex-direction: column;
          }
          
          .search-box, select, .clear-btn, .export-btn {
            width: 100%;
          }

          .info-grid {
            grid-template-columns: 1fr;
          }

          .rounds-grid {
            grid-template-columns: 1fr;
          }

          .overall-result {
            flex-direction: column;
            text-align: center;
          }
        }
      `}</style>
    </div>
  );
};

const ENGLISH_SECTION_META: Record<string, { label: string; emoji: string; color: string }> = {
  reading_comprehension: { label: 'Reading Comprehension', emoji: '📖', color: '#3b82f6' },
  verbal_ability:        { label: 'Verbal Ability',        emoji: '🔤', color: '#8b5cf6' },
  sentence_correction:   { label: 'Sentence Correction',   emoji: '✅', color: '#22c55e' },
  error_detection:       { label: 'Error Detection',       emoji: '🔍', color: '#f59e0b' },
  para_jumbles:          { label: 'Para Jumbles',          emoji: '🔀', color: '#ef4444' },
  email_writing:         { label: 'Email Writing',         emoji: '✉️', color: '#06b6d4' },
  essay_writing:         { label: 'Essay Writing',         emoji: '✍️', color: '#ec4899' },
};

const InstituteEnglishAnswersView: React.FC<{ answers: any[] }> = ({ answers }) => {
  if (!answers.length) return null;
  const grouped: Record<string, any[]> = {};
  for (const a of answers) {
    const s = a.section || 'unknown';
    if (!grouped[s]) grouped[s] = [];
    grouped[s].push(a);
  }
  const OPTIONS = ['A', 'B', 'C', 'D'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {Object.entries(grouped).map(([section, qs]) => {
        const meta = ENGLISH_SECTION_META[section] || { label: section, emoji: '📄', color: '#888' };
        const isMCQ = qs[0]?.answerType !== 'writing';
        const correct = isMCQ ? qs.filter((q: any) => q.isCorrect).length : 0;
        return (
          <div key={section}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, padding: '8px 12px', background: `${meta.color}10`, border: `1px solid ${meta.color}30`, borderRadius: 8 }}>
              <span>{meta.emoji}</span>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: meta.color }}>{meta.label}</span>
              {isMCQ && <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#666' }}>{correct}/{qs.length} correct</span>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {qs.map((ans: any, qi: number) => {
                if (ans.answerType === 'writing') {
                  return (
                    <div key={qi} style={{ background: '#0d0d0d', border: `1px solid ${meta.color}25`, borderRadius: 8, padding: '12px 14px' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: meta.color, marginBottom: 6 }}>{ans.questionText}</div>
                      {ans.prompt && <div style={{ background: '#141414', borderRadius: 6, padding: '8px 10px', fontSize: '0.8rem', color: '#bbb', lineHeight: 1.6, marginBottom: 8 }}>{ans.prompt}</div>}
                      {ans.writtenAnswer ? (
                        <div style={{ background: '#111', border: `1px solid #2a2a2a`, borderRadius: 6, padding: '10px 12px', fontSize: '0.83rem', color: '#ddd', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                          {ans.writtenAnswer}
                          <div style={{ marginTop: 6, fontSize: '0.68rem', color: '#555' }}>{ans.writtenAnswer.trim().split(/\s+/).length} words</div>
                        </div>
                      ) : <div style={{ color: '#555', fontSize: '0.78rem', fontStyle: 'italic' }}>No answer submitted</div>}
                    </div>
                  );
                }
                const borderColor = ans.isCorrect === true ? '#28a745' : ans.isCorrect === false ? '#dc3545' : '#2c2c2c';
                return (
                  <div key={qi} style={{ background: '#0d0d0d', border: `1px solid ${borderColor}`, borderRadius: 8, padding: '10px 14px' }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                      <span style={{ color: '#555', fontSize: '12px', minWidth: 22 }}>Q{qi + 1}.</span>
                      <span style={{ color: '#e0e0e0', fontSize: '13.5px', lineHeight: 1.55 }}>{ans.questionText}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '18px', color: ans.isCorrect === true ? '#28a745' : '#dc3545' }}>{ans.isCorrect === true ? '✓' : ans.isCorrect === false ? '✗' : ''}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingLeft: 30 }}>
                      {OPTIONS.map(opt => {
                        const text = ans[`option${opt}`];
                        if (!text) return null;
                        const isSel = (ans.selectedOption || '').toUpperCase() === opt;
                        const isCorr = (ans.correctAnswer || '').toUpperCase() === opt;
                        return (
                          <div key={opt} style={{ padding: '4px 10px', borderRadius: 5, fontSize: '12px', border: `1px solid ${isCorr ? '#28a745' : isSel ? '#dc3545' : '#252525'}`, background: isCorr ? 'rgba(40,167,69,0.08)' : isSel ? 'rgba(220,53,69,0.08)' : '#111', color: isCorr ? '#28a745' : isSel ? '#dc3545' : '#666' }}>
                            {isSel && !isCorr ? '✗ ' : isCorr ? '✓ ' : ''}{opt}: {text}
                          </div>
                        );
                      })}
                    </div>
                    {ans.explanation && <div style={{ marginTop: 6, paddingLeft: 30, fontSize: '11px', color: '#22c55e' }}>💡 {ans.explanation}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AdminResults;