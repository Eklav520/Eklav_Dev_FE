// The English part's sections (shared by the admin set-up screen and the student exam).
// Grouped by skill — Listening, Speaking, Reading, Grammar, Writing — so an exam can cover LSRW.

export type EnglishSection =
  | 'listen_repeat' | 'listening_passage'
  | 'read_aloud' | 'speaking_topic' | 'story_telling'
  | 'reading_comprehension' | 'jumbled_sentence'
  | 'grammar' | 'verbal_ability' | 'sentence_correction' | 'error_detection' | 'para_jumbles'
  | 'email_writing' | 'essay_writing'

export type SkillGroup = 'listening' | 'speaking' | 'reading' | 'grammar' | 'writing'

export type SectionInfo = {
  key: EnglishSection
  group: SkillGroup
  label: string
  short: string            // what the student does
  scoring: 'auto' | 'match' | 'ai'
  // CSV columns (sections that need a picture / audio are added one at a time instead)
  csv?: string[]
  csvExample?: string[]
  defaults: { marks: number; timeLimit?: number }
}

export const SKILL_GROUPS: { key: SkillGroup; label: string; color: string }[] = [
  { key: 'listening', label: 'Listening', color: '#3b82f6' },
  { key: 'speaking',  label: 'Speaking',  color: '#f97316' },
  { key: 'reading',   label: 'Reading',   color: '#22c55e' },
  { key: 'grammar',   label: 'Grammar',   color: '#a855f7' },
  { key: 'writing',   label: 'Writing',   color: '#ec4899' },
]

const MCQ_COLS = ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctOptionKey', 'explanation', 'marks']

export const SECTIONS: SectionInfo[] = [
  // ── Listening ──
  { key: 'listen_repeat', group: 'listening', label: 'Listen & Repeat', scoring: 'match',
    short: 'Plays a short audio clip, then repeats it aloud. Scored on how many words match.',
    defaults: { marks: 5, timeLimit: 30 } },
  { key: 'listening_passage', group: 'listening', label: 'Listening Passage', scoring: 'auto',
    short: 'Listens to an audio passage, then answers multiple-choice questions on it.',
    defaults: { marks: 1 } },
  // ── Speaking ──
  { key: 'read_aloud', group: 'speaking', label: 'Read Aloud', scoring: 'match',
    short: 'Reads a sentence aloud exactly. Scored on pronunciation — how many words match.',
    csv: ['sentence', 'marks', 'timeLimit'],
    csvExample: ['"Regular exercise helps people maintain a healthy lifestyle.",5,30', '"Reading every day improves vocabulary and focus.",5,30'],
    defaults: { marks: 5, timeLimit: 30 } },
  { key: 'speaking_topic', group: 'speaking', label: 'Speaking Topic', scoring: 'ai',
    short: 'Speaks on a topic within the time limit. AI scores grammar, clarity and relevance.',
    csv: ['prompt', 'marks', 'timeLimit'],
    csvExample: ['"Should exams be conducted online?",5,90', '"Describe your favourite teacher and why.",5,90'],
    defaults: { marks: 5, timeLimit: 90 } },
  { key: 'story_telling', group: 'speaking', label: 'Story Telling', scoring: 'ai',
    short: 'Looks at a picture and the points to include, then tells a story aloud within the time limit.',
    defaults: { marks: 10, timeLimit: 60 } },
  // ── Reading ──
  { key: 'reading_comprehension', group: 'reading', label: 'Reading Comprehension', scoring: 'auto',
    short: 'Reads a passage, then answers multiple-choice questions on it.',
    csv: ['passage', ...MCQ_COLS],
    csvExample: [
      '"Artificial Intelligence is transforming industries by automating repetitive tasks.","What is the main idea of the passage?","AI is replacing all jobs","AI is transforming industries","AI is only used in tech","AI reduces productivity","B","The passage says AI transforms industries",2',
      '"","Why are companies adopting AI?","To reduce salaries","To improve productivity","To avoid teamwork","To slow down work","B","",1',
    ],
    defaults: { marks: 1 } },
  { key: 'jumbled_sentence', group: 'reading', label: 'Jumbled Sentences', scoring: 'auto',
    short: 'Puts the shuffled parts of a sentence back in the right order.',
    csv: ['parts', 'marks'],
    csvExample: ['"The children | charged | the batteries | with careful attention",5', '"She | has been working | here | since 2019",5'],
    defaults: { marks: 5 } },
  // ── Grammar ──
  { key: 'grammar', group: 'grammar', label: 'Grammar', scoring: 'auto',
    short: 'Multiple choice, or fill in the blank (typed answer).',
    csv: ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctOptionKey', 'correctAnswer', 'explanation', 'marks'],
    csvExample: ['"Choose the correct phrase: She ___ English very well.","speak","speaks","speaking","spoken","B","","",1', '"Fill in the blank: He ___ (go) to school every day.","","","","","","goes","",1'],
    defaults: { marks: 1 } },
  { key: 'verbal_ability', group: 'grammar', label: 'Verbal Ability', scoring: 'auto',
    short: 'Synonyms, antonyms, word usage (multiple choice).', csv: MCQ_COLS,
    csvExample: ['"Choose the synonym of \'Abundant\'","Scarce","Plenty","Weak","Rare","B","Abundant means plentiful",1'],
    defaults: { marks: 1 } },
  { key: 'sentence_correction', group: 'grammar', label: 'Sentence Correction', scoring: 'auto',
    short: 'Picks the grammatically correct sentence (multiple choice).', csv: MCQ_COLS,
    csvExample: ['"Identify the correct sentence:","She don\'t like coffee.","She doesn\'t likes coffee.","She doesn\'t like coffee.","She not like coffee.","C","",1'],
    defaults: { marks: 1 } },
  { key: 'error_detection', group: 'grammar', label: 'Error Detection', scoring: 'auto',
    short: 'Finds the part of a sentence with the error (multiple choice).', csv: MCQ_COLS,
    csvExample: ['"Each of the students (A) have (B) submitted (C) their work (D).","A","B","C","D","B","Each takes has",1'],
    defaults: { marks: 1 } },
  { key: 'para_jumbles', group: 'grammar', label: 'Para Jumbles', scoring: 'auto',
    short: 'Picks the right order of jumbled sentences (multiple choice).', csv: MCQ_COLS,
    csvExample: ['"(P) He entered. (Q) Everyone greeted him. (R) The meeting had started. (S) He apologised.","P-Q-R-S","P-R-S-Q","R-P-S-Q","Q-P-R-S","C","",2'],
    defaults: { marks: 2 } },
  // ── Writing ──
  { key: 'email_writing', group: 'writing', label: 'Email Writing', scoring: 'ai',
    short: 'Writes an email for a scenario. AI scores grammar, tone and structure.',
    defaults: { marks: 15 } },
  { key: 'essay_writing', group: 'writing', label: 'Essay Writing', scoring: 'ai',
    short: 'Writes an essay on a topic. AI scores grammar, vocabulary and structure.',
    defaults: { marks: 15 } },
]

export const SECTION_BY_KEY = Object.fromEntries(SECTIONS.map(s => [s.key, s])) as Record<EnglishSection, SectionInfo>
export const groupColor = (g: SkillGroup) => SKILL_GROUPS.find(x => x.key === g)?.color || '#888'

export const SCORING_LABEL: Record<SectionInfo['scoring'], string> = {
  auto: 'Auto-scored',
  match: 'Auto-scored · word match',
  ai: 'AI-scored · admin can edit',
}

export const MCQ_SECTION_KEYS: EnglishSection[] = ['reading_comprehension', 'listening_passage', 'verbal_ability', 'sentence_correction', 'error_detection', 'para_jumbles']
export const SPOKEN_SECTION_KEYS: EnglishSection[] = ['listen_repeat', 'read_aloud', 'speaking_topic', 'story_telling']
