/**
 * Level-wise grammar course for English Practice.
 *
 *   Level (Beginner / Intermediate / Advanced)
 *     └─ the same 6 modules in every level, taught at that level's depth
 *          └─ lessons (explanation + rules with examples + common mistakes)
 *          └─ exams: a built-in quick check (below) + any number of exams from the
 *             admin exam bank (/eklavadmin/grammar-exams, loaded from the API)
 *
 * An exam is passed at PASS_PERCENT. A module is "completed" when the student has
 * passed MODULE_PASS_EXAMS of its exams (or all of them, if it has fewer).
 * Completing every module of a level unlocks the next level.
 *
 * Progress ids: built-in exams use `l<level>-<module key>` (e.g. "l1-tenses"), bank
 * exams use "x-<mongo id>" — never rename a module key or lesson id once shipped.
 * The lesson content lives in ./content/level{1,2,3}.ts.
 * Text markup: wrap a word/phrase in *asterisks* to highlight it.
 */
import { LEVEL1_MODULES } from './content/level1'
import { LEVEL2_MODULES } from './content/level2'
import { LEVEL3_MODULES } from './content/level3'

export const PASS_PERCENT = 70
/** Exams a student must pass to complete a module (capped at the number of exams it has). */
export const MODULE_PASS_EXAMS = 3

export type GrammarRule = { title: string; text: string; examples: string[] }
export type GrammarMistake = { wrong: string; right: string; why: string }
export type GrammarQuestion = { q: string; options: string[]; answer: number; explain: string }
export type GrammarLesson = {
  id: string
  title: string
  summary: string
  minutes: number
  intro: string
  rules: GrammarRule[]
  mistakes?: GrammarMistake[]
  tip?: string
}
export type ModuleKey = 'parts-of-speech' | 'articles' | 'tenses' | 'prepositions' | 'sentence-formation' | 'essential-grammar'
export type GrammarModule = { key: ModuleKey; lessons: GrammarLesson[]; exam: GrammarQuestion[] }
export type GrammarLevel = {
  id: number
  name: string
  tagline: string
  color: string
  bg: string
  modules: GrammarModule[]
}

/** The six modules every level follows (same order everywhere). */
export const MODULE_INFO: Record<ModuleKey, { no: number; title: string; covers: string }> = {
  'parts-of-speech': { no: 1, title: 'Parts of Speech', covers: 'Nouns, Pronouns, Verbs, Adjectives, Adverbs, Conjunctions, Interjections' },
  'articles': { no: 2, title: 'Articles', covers: 'A, An, The, Zero Article' },
  'tenses': { no: 3, title: 'Tenses', covers: 'Present, Past, Future and their 12 forms' },
  'prepositions': { no: 4, title: 'Prepositions', covers: 'Time, Place, Direction, Movement and Usage' },
  'sentence-formation': { no: 5, title: 'Sentence Formation', covers: 'Subject, Verb, Object, Questions, Negatives, WH Questions' },
  'essential-grammar': { no: 6, title: 'Essential Grammar', covers: 'Modals, Subject-Verb Agreement, Active/Passive Voice, Direct/Indirect Speech, Conditionals' },
}

export const GRAMMAR_LEVELS: GrammarLevel[] = [
  { id: 1, name: 'Beginner', tagline: 'Word classes, articles, simple tenses and basic sentences.', color: '#16a34a', bg: '#f0fdf4', modules: LEVEL1_MODULES },
  { id: 2, name: 'Intermediate', tagline: 'Continuous & perfect tenses, collocations, complex sentences.', color: '#2563eb', bg: '#eff6ff', modules: LEVEL2_MODULES },
  { id: 3, name: 'Advanced', tagline: 'All 12 tenses, reported speech, conditionals, professional usage.', color: '#7c3aed', bg: '#f5f3ff', modules: LEVEL3_MODULES },
]

export const examId = (levelId: number, key: ModuleKey) => `l${levelId}-${key}`

export type FlatLesson = GrammarLesson & { levelId: number; moduleKey: ModuleKey; lessonNo: number }
export type FlatExam = { id: string; levelId: number; moduleKey: ModuleKey; title: string; questions: GrammarQuestion[] }

export const ALL_LESSONS: FlatLesson[] = GRAMMAR_LEVELS.flatMap(l =>
  l.modules.flatMap(m => m.lessons.map((lesson, i) => ({ ...lesson, levelId: l.id, moduleKey: m.key, lessonNo: i + 1 }))),
)

export const ALL_EXAMS: FlatExam[] = GRAMMAR_LEVELS.flatMap(l =>
  l.modules.map(m => ({ id: examId(l.id, m.key), levelId: l.id, moduleKey: m.key, title: MODULE_INFO[m.key].title, questions: m.exam })),
)

/** Course order inside one level: each module's lessons followed by its exam. */
export type CourseStep = { kind: 'lesson'; lesson: FlatLesson } | { kind: 'exam'; exam: FlatExam }
export const levelSteps = (levelId: number): CourseStep[] => {
  const level = GRAMMAR_LEVELS.find(l => l.id === levelId)
  if (!level) return []
  return level.modules.flatMap(m => [
    ...ALL_LESSONS.filter(x => x.levelId === levelId && x.moduleKey === m.key).map(lesson => ({ kind: 'lesson' as const, lesson })),
    { kind: 'exam' as const, exam: ALL_EXAMS.find(e => e.id === examId(levelId, m.key))! },
  ])
}
