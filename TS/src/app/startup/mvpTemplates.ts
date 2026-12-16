/* Build MVP: the format each deliverable should follow. Students view it in the app and download it
   as a Word document (or a README for code) to fill in. The Eklav team can replace any download with
   its own file from MVP Resources ("template for" a milestone). */

export type TplBlock = {
  h: string
  /** what to write in this section */
  tip: string
  list?: string[]
  table?: { cols: string[]; rows: string[][] }
  /** monospace example: folder tree, README, script */
  code?: string
}
export type MvpTemplate = {
  title: string
  intro: string
  /** downloaded file name; .doc opens in Word / Google Docs, .md in any editor */
  file: string
  blocks: TplBlock[]
  checklist: string[]
}

const README = `# <Project name>
One line: what it does and for whom.

## Features
- Feature 1 — what the user can do
- Feature 2

## Tech stack
Frontend: React · Backend: Node.js / Express · Database: MongoDB

## Setup
1. git clone <repo-url>
2. cd <project> && npm install
3. Copy .env.example to .env and fill the values
4. npm run dev  →  http://localhost:3000

## Environment variables
| Name | Example | Purpose |
|------|---------|---------|
| DB_URL | mongodb://localhost/app | Database |

## Test login
Email: demo@example.com · Password: demo123

## Screenshots
![Home](docs/screens/home.png)

## Team
Name — role — email`

const TREE = `<project>/
├── README.md            ← how to set up and run (see template)
├── .env.example         ← variable names only, never real secrets
├── docs/
│   ├── architecture.png
│   └── screens/         ← screenshots used in the README
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   └── services/    ← API calls
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   ├── models/
│   │   └── services/
│   └── package.json
└── tests/`

export const MVP_TEMPLATES: Record<string, MvpTemplate> = {
  plan: {
    title: 'Project Plan',
    intro: 'A 4–8 page plan your reviewer can read in 10 minutes. Keep each section short and specific to your idea.',
    file: 'Project_Plan_Template.doc',
    blocks: [
      { h: '1. Project Overview', tip: 'Project name, team name and members, the problem in one paragraph and your solution in one paragraph.' },
      { h: '2. Objectives & Scope', tip: 'What the MVP will do — and what it will not do yet.', list: ['In scope: the 3–5 features the MVP must have', 'Out of scope: features planned for later', 'Success metric: e.g. “50 students place orders in the pilot week”'] },
      { h: '3. Target Users', tip: 'Who uses it and what they need.', table: { cols: ['User type', 'Need', 'How the MVP helps'], rows: [['Student', 'Skip the canteen queue', 'Pre-order and pick up'], ['Canteen staff', 'Know demand in advance', 'Order dashboard']] } },
      { h: '4. Technology Stack', tip: 'Each layer, the technology and why you chose it.', table: { cols: ['Layer', 'Technology', 'Why'], rows: [['Frontend', 'React', 'Team knows it; fast to build'], ['Backend', 'Node.js / Express', 'Same language as frontend'], ['Database', 'MongoDB', 'Flexible schema for the MVP'], ['Hosting', 'Render / Vercel', 'Free tier']] } },
      { h: '5. System Design', tip: 'An architecture diagram (boxes and arrows) and how data flows between frontend, backend, database and any external APIs.' },
      { h: '6. Module List', tip: 'Break the MVP into modules with an owner and an estimate.', table: { cols: ['Module', 'What it does', 'Owner', 'Weeks'], rows: [['Login', 'Sign up / sign in', 'Rahul', '1'], ['Menu & ordering', 'Browse menu, place order', 'Priya', '2'], ['Admin dashboard', 'See and update orders', 'Kiran', '2']] } },
      { h: '7. Timeline', tip: 'Week-by-week plan up to the final demo.', table: { cols: ['Week', 'Milestone'], rows: [['1–2', 'Setup, UI design'], ['3–6', 'Core development'], ['7', 'Testing'], ['8', 'Final MVP & demo']] } },
      { h: '8. Risks & Mitigation', tip: 'What could go wrong and what you will do about it (2–4 rows).' },
    ],
    checklist: ['Every section filled in', 'Architecture diagram included', 'Module owners named', 'Saved as PDF before uploading'],
  },
  design: {
    title: 'UI / Prototype Design',
    intro: 'Show what the user will see and how they move through the app. A Figma link plus a short PDF works best.',
    file: 'UI_Design_Template.doc',
    blocks: [
      { h: '1. Design Goals & Users', tip: 'Who the screens are for (1–2 personas) and the 2–3 things the design must make easy.' },
      { h: '2. User Flow', tip: 'A diagram of the main journey, screen by screen.', list: ['Example: Login → Menu → Item details → Cart → Pay → Order status'] },
      { h: '3. Wireframes', tip: 'Low-fidelity sketches of each main screen (hand-drawn photos are fine).' },
      { h: '4. UI Screens', tip: 'High-fidelity screens with the purpose of each.', table: { cols: ['Screen', 'Purpose', 'Key elements'], rows: [['Menu', 'Browse today’s food', 'Search, categories, add to cart'], ['Cart', 'Review the order', 'Items, total, pickup time'], ['Order status', 'Track the order', 'Status steps, pickup code']] } },
      { h: '5. Prototype Link', tip: 'A clickable Figma / Adobe XD / Canva prototype link with view access for anyone.' },
      { h: '6. Design System', tip: 'Colours (hex codes), fonts, and common components (buttons, cards, inputs).' },
      { h: '7. User Feedback', tip: 'Show the prototype to 3–5 real users and list what you changed because of their feedback.' },
    ],
    checklist: ['All main screens covered', 'Prototype link opens without login', 'User flow diagram included', 'Feedback from at least 3 users'],
  },
  source: {
    title: 'Source Code Package',
    intro: 'Upload a ZIP of your project (or a GitHub link) that a reviewer can download, set up and run by following your README.',
    file: 'README_Template.md',
    blocks: [
      { h: 'Folder structure', tip: 'Keep frontend, backend, docs and tests in clear folders.', code: TREE },
      { h: 'README.md', tip: 'Put this at the root of the project and fill in every section.', code: README },
      { h: 'Before you zip', tip: 'Make the package small and safe.', list: ['Delete node_modules, build/dist and virtual-env folders', 'Never include .env or real passwords — add .env.example instead', 'Check it runs on a fresh machine using only the README steps'] },
    ],
    checklist: ['README with setup steps', 'Runs with the documented commands', 'No node_modules or secrets in the ZIP', 'Core features working'],
  },
  report: {
    title: 'Test Report',
    intro: 'Show that you tested the MVP properly: what you tested, what failed and what you fixed.',
    file: 'Test_Report_Template.doc',
    blocks: [
      { h: '1. Test Scope', tip: 'Which modules and features were tested, and which were not.' },
      { h: '2. Test Environment', tip: 'Devices, browsers / Android versions, and the build you tested.', list: ['Example: Chrome 120 on Windows 11, Android 13 (Samsung M32), build v0.3'] },
      { h: '3. Test Cases', tip: 'At least 15 cases across all modules.', table: { cols: ['ID', 'Module', 'Scenario', 'Expected result', 'Actual result', 'Status'], rows: [['TC-01', 'Login', 'Valid email and password', 'Opens the menu', 'Opens the menu', 'Pass'], ['TC-02', 'Login', 'Wrong password', 'Shows an error', 'App crashed', 'Fail → Fixed'], ['TC-03', 'Cart', 'Add 2 items, remove 1', 'Total updates', 'Total updates', 'Pass']] } },
      { h: '4. Bugs Found & Fixed', tip: 'Every failed case becomes a bug row.', table: { cols: ['Bug ID', 'Description', 'Severity', 'Fix', 'Status'], rows: [['BUG-01', 'Crash on wrong password', 'High', 'Handled the 401 response', 'Fixed']] } },
      { h: '5. User Testing', tip: 'What happened when 5–10 real users tried it: time taken, problems faced, what they liked.' },
      { h: '6. Summary', tip: 'Pass rate (e.g. 18 / 20 passed), known issues still open and what you will fix next.' },
    ],
    checklist: ['15+ test cases', 'Every failure has a bug row', 'Real-user testing included', 'Saved as PDF'],
  },
  final_code: {
    title: 'Final Code Package',
    intro: 'The complete, working MVP. Same format as the core code, plus release notes and a user guide.',
    file: 'README_Final_Template.md',
    blocks: [
      { h: 'Folder structure', tip: 'Same as the core package, with a docs/user-guide.pdf added.', code: TREE.replace('├── docs/', '├── docs/\n│   ├── user-guide.pdf   ← for end users (see below)') },
      { h: 'README.md', tip: 'Update the README from the core stage and add a Release notes section.', code: `${README}\n\n## Release notes (v1.0)\n- What changed since the core build\n- Bugs fixed from the test report\n- Known limitations` },
      { h: 'User guide (docs/user-guide.pdf)', tip: '2–5 pages for a first-time user.', list: ['How to sign up and log in', 'Each main task, step by step with screenshots', 'FAQs and who to contact for help'] },
    ],
    checklist: ['All features from the plan working', 'Release notes added', 'User guide included', 'No secrets in the package'],
  },
  demo: {
    title: 'Demo Video',
    intro: 'A 3–5 minute screen recording with voice-over that a judge can understand without any other document.',
    file: 'Demo_Video_Script_Template.doc',
    blocks: [
      { h: 'Video plan', tip: 'Follow this order and timing.', table: { cols: ['Part', 'Time', 'What to show and say'], rows: [['Intro', '0:00–0:20', 'Team name, project name, one-line pitch'], ['Problem', '0:20–0:50', 'The problem with a real example or number'], ['Live demo', '0:50–3:30', 'Walk through the main user journey in the working app'], ['How it works', '3:30–4:00', 'Architecture and tech stack in one slide'], ['Impact & next steps', '4:00–4:40', 'Pilot results, users, what you build next']] } },
      { h: 'Recording tips', tip: 'Make it easy to watch.', list: ['1080p screen recording (OBS / Loom / phone screen recorder)', 'Clear voice, no background music over speech', 'Use real-looking data, not “test test”', 'MP4 under 200 MB — or upload to YouTube (unlisted) and add the link'] },
    ],
    checklist: ['3–5 minutes long', 'Shows the working app, not slides only', 'Voice-over explains each step', 'MP4 under 200 MB or a YouTube link'],
  },
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The template as a file to fill in: a Word document (HTML Word opens natively) or a Markdown README. */
export const templateFile = (t: MvpTemplate, projectTitle: string): Blob => {
  if (t.file.endsWith('.md')) {
    const md = [
      `# ${t.title} — ${projectTitle}`, '', t.intro, '',
      ...t.blocks.flatMap((b) => [`## ${b.h}`, b.tip, '', ...(b.code ? ['```', b.code, '```', ''] : []), ...(b.list ? [...b.list.map((x) => `- ${x}`), ''] : [])]),
      '## Checklist', ...t.checklist.map((c) => `- [ ] ${c}`), '',
    ].join('\n')
    return new Blob([md], { type: 'text/markdown;charset=utf-8' })
  }
  const body = t.blocks.map((b) => `
    <h2>${esc(b.h)}</h2>
    <p class="tip">${esc(b.tip)}</p>
    ${b.list ? `<ul>${b.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${b.table ? `<table><tr>${b.table.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${b.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}<tr>${b.table.cols.map(() => '<td>&nbsp;</td>').join('')}</tr></table>` : ''}
    ${b.code ? `<pre>${esc(b.code)}</pre>` : ''}
    <p class="write">Write here…</p>`).join('')
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${esc(t.title)}</title>
<style>
body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #1f2937; }
h1 { color: #4c1d95; font-size: 20pt; margin-bottom: 2pt; } h2 { color: #5b21b6; font-size: 13pt; margin: 16pt 0 4pt; border-bottom: 1px solid #ddd6fe; }
.sub { color: #6b7280; } .tip { color: #6b7280; font-style: italic; margin: 0 0 6pt; } .write { color: #9ca3af; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0; } th { background: #ede9fe; color: #4c1d95; text-align: left; }
th, td { border: 1px solid #c4b5fd; padding: 5pt 7pt; font-size: 10pt; } pre { font-family: Consolas, monospace; font-size: 9pt; background: #f5f3ff; padding: 8pt; }
</style></head>
<body>
<h1>${esc(t.title)}</h1>
<p class="sub">${esc(projectTitle)} · Eklav Startup Centre — Build MVP</p>
<p>${esc(t.intro)}</p>
${body}
<h2>Checklist before you upload</h2>
<ul>${t.checklist.map((c) => `<li>☐ ${esc(c)}</li>`).join('')}</ul>
</body></html>`
  return new Blob(['﻿', html], { type: 'application/msword' })
}
