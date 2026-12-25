/* LSRW difficulty levels. Questions belong to a level and the exam sets of each level are
   separate (Eklav_Dev_BE/src/utils/lsrwLevels.js). The exam screen sets the level of the set
   being written, and the section windows add it when they load that set's questions. */

export type LsrwLevel = 'beginner' | 'medium' | 'advanced'

export const LEVELS: { key: LsrwLevel; label: string; color: string; sub: string }[] = [
  { key: 'beginner', label: 'Beginner', color: '#16a34a', sub: 'Everyday words and short sentences' },
  { key: 'medium', label: 'Medium', color: '#ea580c', sub: 'Longer passages and harder grammar' },
  { key: 'advanced', label: 'Advanced', color: '#7c3aed', sub: 'Professional and fluent English' },
]
export const levelLabel = (l: LsrwLevel) => LEVELS.find((x) => x.key === l)?.label || 'Beginner'

let current: LsrwLevel = 'beginner'
export const setLsrwLevel = (l: LsrwLevel) => { current = l }
export const getLsrwLevel = () => current
/** `&level=…` to add after `?set=N` */
export const levelQS = () => `&level=${current}`
