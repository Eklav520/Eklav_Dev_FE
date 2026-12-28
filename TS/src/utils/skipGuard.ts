/* Stops college students from jumping ahead in a course video. Time counts as watched only when it
   was really played; going back is always fine. The app has the same rule: src/utils/skipGuard.js */

// The player's own small jumps and rounding
const SLACK_SECONDS = 1.5

export const createSkipGuard = () => {
  let furthest = 0
  let checkedAt = Date.now()

  return {
    /** Everything up to here has been watched already. */
    allowUpTo(seconds: number) {
      furthest = Math.max(furthest, seconds)
    },
    /** Call when playing starts, so the time spent paused is not counted as watched. */
    restartClock() {
      checkedAt = Date.now()
    },
    /** True when `seconds` could have been reached by playing. */
    reached(seconds: number, speed: number, playing: boolean) {
      const now = Date.now()
      const played = playing ? ((now - checkedAt) / 1000) * speed : 0
      if (seconds > furthest + played + SLACK_SECONDS) return false
      furthest = Math.max(furthest, seconds)
      checkedAt = now
      return true
    },
    /** True when the student may move straight to `seconds`. */
    canSeekTo: (seconds: number) => seconds <= furthest + 0.5,
    furthest: () => furthest,
  }
}
