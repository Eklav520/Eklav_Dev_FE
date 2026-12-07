import { useSearchParams } from 'react-router-dom'

// The three levels every English Practice section follows
// (Grammar, Listening, Reading, Vocabulary). The chosen level lives in the
// URL (?level=) so the overview card, the section screen and a reload agree,
// and it is sent to the server so the questions match the level.
export type PracticeLevel = 'beginner' | 'intermediate' | 'advanced'

export const PRACTICE_LEVELS: { id: PracticeLevel; n: 1 | 2 | 3; label: string }[] = [
  { id: 'beginner', n: 1, label: 'Beginner' },
  { id: 'intermediate', n: 2, label: 'Intermediate' },
  { id: 'advanced', n: 3, label: 'Advanced' },
]

export const readLevel = (v: string | null | undefined): PracticeLevel =>
  v === 'intermediate' || v === 'advanced' ? v : 'beginner'

export const levelNumber = (l: PracticeLevel) => (l === 'advanced' ? 3 : l === 'intermediate' ? 2 : 1)

export const levelFromNumber = (n: number): PracticeLevel => (n >= 3 ? 'advanced' : n === 2 ? 'intermediate' : 'beginner')

/** Level stored in ?level=, keeping every other query param (e.g. ?view=). */
export function usePracticeLevel(): [PracticeLevel, (l: PracticeLevel) => void] {
  const [params, setParams] = useSearchParams()
  const level = readLevel(params.get('level'))
  const setLevel = (l: PracticeLevel) =>
    setParams(prev => {
      const next = new URLSearchParams(prev)
      next.set('level', l)
      return next
    }, { replace: true })
  return [level, setLevel]
}
