/* Built-in templates for the standard mini project deliverables.
   Students preview them on the Submission tab and download them as Word files;
   a template the faculty uploads for an item replaces the built-in one. */

export type TemplateBlock =
  | { kind: 'note'; text: string }                        // guidance: what to write here
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'code'; text: string }
export type TemplateSection = { heading: string; blocks: TemplateBlock[] }
export type DeliverableTemplate = {
  title: string                 // "Project Report"
  purpose: string               // one line: what this file is for
  fileTip: string               // how to name / package the upload
  cover?: [string, string][]    // label → prefilled value ('' = student fills it)
  sections: TemplateSection[]
}
export type TemplateContext = { project: string; technology?: string }

const note = (text: string): TemplateBlock => ({ kind: 'note', text })
const list = (...items: string[]): TemplateBlock => ({ kind: 'list', items })
const table = (head: string[], ...rows: string[][]): TemplateBlock => ({ kind: 'table', head, rows })
const code = (text: string): TemplateBlock => ({ kind: 'code', text })

/** A folder layout that fits the project's technology. */
const folderTree = (tech = ''): string => {
  if (/java|spring|swing|jsp/i.test(tech)) {
    return [
      'ProjectName/',
      '├── src/',
      '│   ├── model/      entity classes (one class per table)',
      '│   ├── dao/        database access (JDBC / JPA)',
      '│   ├── service/    business logic and validation',
      '│   ├── ui/         console menus or Swing / JavaFX screens',
      '│   └── Main.java   entry point',
      '├── database/',
      '│   └── schema.sql  CREATE TABLE statements + sample data',
      '├── lib/            JDBC driver .jar (if not using Maven)',
      '└── README.md',
    ].join('\n')
  }
  if (/python|django|flask/i.test(tech)) {
    return [
      'project_name/',
      '├── app/',
      '│   ├── models.py     data classes / ORM models',
      '│   ├── services.py   business logic',
      '│   ├── db.py         database connection',
      '│   └── ui.py         menus or web views',
      '├── database/',
      '│   └── schema.sql',
      '├── main.py           entry point',
      '├── requirements.txt',
      '└── README.md',
    ].join('\n')
  }
  if (/mern|mean|react|node|express|javascript|\bjs\b|angular|vue/i.test(tech)) {
    return [
      'project-name/',
      '├── client/           React (or other) front end',
      '│   ├── src/components/',
      '│   ├── src/pages/',
      '│   └── package.json',
      '├── server/',
      '│   ├── models/       database schemas',
      '│   ├── routes/       API endpoints',
      '│   ├── controllers/  request handling',
      '│   ├── index.js',
      '│   └── package.json',
      '├── .env.example      settings needed to run (no real passwords)',
      '└── README.md',
    ].join('\n')
  }
  if (/\bc\b|c\+\+|cpp/i.test(tech)) {
    return [
      'ProjectName/',
      '├── include/   header files (.h)',
      '├── src/       source files (.c / .cpp), main in main.c',
      '├── data/      sample input / data files',
      '├── Makefile   (or build steps in README)',
      '└── README.md',
    ].join('\n')
  }
  return [
    'ProjectName/',
    '├── src/        all source code, grouped by module',
    '├── database/   schema / sample data (if the project uses one)',
    '├── assets/     images, sample input files',
    '└── README.md   how to set up and run the project',
  ].join('\n')
}

const BUILDERS: Record<string, (c: TemplateContext) => DeliverableTemplate> = {
  document: c => ({
    title: 'Project Report',
    purpose: 'The complete write-up of your project, from the problem to the result.',
    fileTip: 'Submit as PDF (preferred) or DOCX. Name it RollNo_ProjectName_Report.pdf',
    cover: [
      ['Project Title', c.project], ['Technology', c.technology || ''], ['Student Name', ''], ['Roll Number', ''],
      ['Branch & Year', ''], ['Faculty Guide', ''], ['Institute', ''], ['Date of Submission', ''],
    ],
    sections: [
      { heading: '1. Abstract', blocks: [note('In 150–200 words: what you built, why, the technology used and the main result.')] },
      { heading: '2. Introduction', blocks: [
        note('Background of the problem and why it matters.'),
        list('Objectives: 3–5 clear goals of the project', 'Scope: what the system covers and what it does not'),
      ] },
      { heading: '3. Problem Statement', blocks: [note('Restate the problem given by your faculty in your own words, and who the users are.')] },
      { heading: '4. Requirements', blocks: [
        list('Functional requirements: what the system must do (one per line)', 'Non-functional requirements: performance, security, usability'),
        table(['Type', 'Requirement'], ['Software', 'e.g. JDK 17, MySQL 8, VS Code'], ['Hardware', 'e.g. 4 GB RAM, any OS']),
      ] },
      { heading: '5. System Design', blocks: [
        note('Summarise the design and refer to your Project Blueprint for the diagrams.'),
        list('Architecture overview', 'Modules and what each one does', 'Database design (tables and relationships)', 'Flow of the main operation'),
      ] },
      { heading: '6. Implementation', blocks: [
        note('Explain how each module was built. Include short code snippets only for the important parts.'),
        table(['Module', 'Description', 'Main classes / files'], ['', '', ''], ['', '', '']),
      ] },
      { heading: '7. Testing', blocks: [
        table(['Test ID', 'Test case', 'Input', 'Expected result', 'Actual result', 'Status'],
          ['TC01', '', '', '', '', 'Pass / Fail'], ['TC02', '', '', '', '', '']),
      ] },
      { heading: '8. Output', blocks: [note('Add screenshots of the main screens with a caption under each (Figure 1: Login screen…).')] },
      { heading: '9. Conclusion and Future Scope', blocks: [note('What you achieved, what you learned and what could be added next.')] },
      { heading: '10. References', blocks: [list('Books, websites and documentation you used (title, author / site, link)')] },
    ],
  }),

  source: c => ({
    title: 'Source Code',
    purpose: 'Your complete, runnable code in one ZIP file with a README that explains how to run it.',
    fileTip: 'Upload one ZIP file named RollNo_ProjectName_Source.zip',
    sections: [
      { heading: '1. Folder Structure', blocks: [
        note(`A clean layout for a ${c.technology || 'software'} project. Adjust the names to fit your project.`),
        code(folderTree(c.technology)),
      ] },
      { heading: '2. README.md must contain', blocks: [list(
        'Project name and a one-paragraph description',
        'Software needed to run it (with versions)',
        'How to set up the database (run database/schema.sql)',
        'Steps to build and run the project',
        'Sample login / test data, if any',
        'What each main folder contains',
      )] },
      { heading: '3. Code Checklist', blocks: [list(
        'Meaningful names for classes, methods and variables',
        'A short comment at the top of each file explaining its purpose',
        'Input validation and error messages for wrong input',
        'No hard-coded real passwords: use a config / .env.example file',
        'Remove build output and dependencies (bin/, target/, node_modules/, __pycache__/) before zipping',
        'The ZIP opens and runs on another computer by following the README',
      )] },
    ],
  }),

  blueprint: () => ({
    title: 'Project Blueprint',
    purpose: 'The design of your system: how it is structured before and while you build it.',
    fileTip: 'Submit as PDF. Draw diagrams with draw.io, Lucidchart or by hand (scanned clearly). Name it RollNo_ProjectName_Blueprint.pdf',
    sections: [
      { heading: '1. System Architecture', blocks: [note('A block diagram of the layers (User Interface → Business Logic → Database) and how they talk to each other.')] },
      { heading: '2. Modules', blocks: [table(['Module', 'Responsibility', 'Used by'], ['e.g. User Management', 'Register, login, profile', 'Admin, Customer'], ['', '', ''])] },
      { heading: '3. Use Case Diagram', blocks: [note('The actors (Admin, User…) and what each one can do in the system.')] },
      { heading: '4. ER Diagram / Database Design', blocks: [
        note('Every table with its primary key, foreign keys and relationships (1–1, 1–N, N–N).'),
        table(['Table', 'Key fields', 'Relationship'], ['e.g. orders', 'order_id (PK), user_id (FK)', 'many orders → one user'], ['', '', '']),
      ] },
      { heading: '5. Flowchart', blocks: [note('Step-by-step flow of the main operation (for example: search → add to cart → place order).')] },
      { heading: '6. Class / Sequence Diagram (optional)', blocks: [note('Main classes with their fields and methods, or the order of calls for one feature.')] },
    ],
  }),

  output: () => ({
    title: 'Output',
    purpose: 'Proof that the project works: screenshots of every main screen, or a short demo video.',
    fileTip: 'Upload a PDF of captioned screenshots, or a 2–5 minute MP4 demo. Name it RollNo_ProjectName_Output.pdf / .mp4',
    sections: [
      { heading: '1. Screenshots', blocks: [
        note('One screenshot per feature, in the order a user would use them, each with a caption.'),
        table(['Figure', 'Screen', 'What it shows'], ['Figure 1', 'Login', 'Valid login takes the user to the dashboard'], ['Figure 2', '', ''], ['Figure 3', '', '']),
      ] },
      { heading: '2. Sample Runs', blocks: [table(['Input', 'Output', 'Remarks'], ['', '', ''], ['', '', ''])] },
      { heading: '3. Demo Video Checklist (if you upload a video)', blocks: [list(
        'Start the application from scratch',
        'Show every main feature once',
        'Show what happens with wrong input (validation / error message)',
        'Show the data saved in the database, if the project uses one',
        'Keep it between 2 and 5 minutes, with clear audio or captions',
      )] },
    ],
  }),

  conclusion: () => ({
    title: 'Conclusion',
    purpose: 'Your reflection on the project: what was achieved, what was hard and what you learned.',
    fileTip: 'Submit as PDF or DOCX (1–2 pages). Name it RollNo_ProjectName_Conclusion.pdf',
    sections: [
      { heading: '1. Summary', blocks: [note('In one paragraph: what the system does and how well it solves the problem.')] },
      { heading: '2. Objectives Achieved', blocks: [table(['Objective', 'Achieved?', 'Notes'], ['', 'Yes / Partly / No', ''], ['', '', ''])] },
      { heading: '3. Challenges Faced', blocks: [table(['Challenge', 'How it was solved'], ['', ''], ['', ''])] },
      { heading: '4. Learnings', blocks: [list('Technical skills (languages, tools, concepts)', 'Other skills (planning, debugging, teamwork, documentation)')] },
      { heading: '5. Limitations', blocks: [note('What the current version cannot do yet.')] },
      { heading: '6. Future Enhancements', blocks: [list('Features you would add next and why')] },
    ],
  }),
}

// Custom items are matched by name ("Final Report" → report template)
const BY_LABEL: [RegExp, string][] = [
  [/report|document/i, 'document'],
  [/source|code/i, 'source'],
  [/blueprint|design|architecture|diagram|uml/i, 'blueprint'],
  [/output|screenshot|demo|result/i, 'output'],
  [/conclusion|learning|reflection/i, 'conclusion'],
]

/** The built-in template that fits a deliverable, or null. */
export const builtInTemplate = (d: { key?: string; label?: string }, ctx: TemplateContext): DeliverableTemplate | null => {
  const key = d.key && BUILDERS[d.key] ? d.key : BY_LABEL.find(([re]) => re.test(d.label || ''))?.[1]
  return key ? BUILDERS[key](ctx) : null
}

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').slice(0, 60) || 'Project'

/** Builds the template as a Word file and downloads it. */
export const downloadTemplateDocx = async (tpl: DeliverableTemplate, ctx: TemplateContext) => {
  const {
    Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ShadingType,
  } = await import('docx')

  const ORANGE = 'EA580C', GRAY = '64748B', LINE = 'CBD5E1'
  const border = { style: BorderStyle.SINGLE, size: 4, color: LINE }
  const borders = { top: border, bottom: border, left: border, right: border }
  const cell = (text: string, head = false, width?: number) => new TableCell({
    borders,
    width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: 'FFF7ED' } : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: head, size: 20 })] })],
  })
  const grid = (head: string[] | null, rows: string[][], widths?: number[]) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      ...(head ? [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, true, widths?.[i])) })] : []),
      ...rows.map(r => new TableRow({ children: r.map((v, i) => cell(v, !head && i === 0, widths?.[i])) })),
    ],
  })

  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new TextRun({ text: ctx.project, bold: true, size: 36, color: '0F172A' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: tpl.title, bold: true, size: 28, color: ORANGE })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 360 }, children: [new TextRun({ text: tpl.purpose, italics: true, size: 20, color: GRAY })] }),
  ]
  if (tpl.cover?.length) {
    children.push(grid(null, tpl.cover.map(([k, v]) => [k, v]), [35, 65]))
    children.push(new Paragraph({ text: '', spacing: { after: 240 } }))
  }
  for (const s of tpl.sections) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 }, children: [new TextRun({ text: s.heading, bold: true, color: '0F172A' })] }))
    for (const b of s.blocks) {
      if (b.kind === 'note') {
        children.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: `[${b.text}]`, italics: true, color: GRAY, size: 20 })] }))
      } else if (b.kind === 'list') {
        b.items.forEach(t => children.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text: t, size: 21 })] })))
      } else if (b.kind === 'table') {
        children.push(grid(b.head, b.rows))
        children.push(new Paragraph({ text: '', spacing: { after: 120 } }))
      } else {
        b.text.split('\n').forEach(line => children.push(new Paragraph({
          spacing: { after: 0 }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
          children: [new TextRun({ text: line || ' ', font: 'Consolas', size: 18 })],
        })))
        children.push(new Paragraph({ text: '', spacing: { after: 120 } }))
      }
    }
  }
  children.push(new Paragraph({ spacing: { before: 360 }, children: [new TextRun({ text: `Submission: ${tpl.fileTip}`, italics: true, size: 18, color: GRAY })] }))

  const doc = new Document({
    creator: 'Eklav',
    title: `${ctx.project} – ${tpl.title}`,
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [{ properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } }, children }],
  })
  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug(ctx.project)}_${slug(tpl.title)}_Template.docx`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
