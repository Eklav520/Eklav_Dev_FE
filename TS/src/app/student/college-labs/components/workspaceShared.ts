/* Shared by the College Labs Sandbox and the Mini Project workspace: project-file rules
   (the same ones the server enforces in judge0Project.js) and the editor language per file. */

export type ProjectFile = { path: string; content: string }

export const MAX_FILE_BYTES = 512 * 1024
export const MAX_PROJECT_BYTES = 2 * 1024 * 1024
export const MAX_PROJECT_FILES = 80

export function isValidPath(filePath: string): boolean {
  return !!filePath &&
    filePath.length <= 180 &&
    /^[A-Za-z0-9._/-]+$/.test(filePath) &&
    !filePath.startsWith('/') &&
    !filePath.includes('\\') &&
    !filePath.split('/').some(part => !part || part === '.' || part === '..') &&
    filePath !== 'run.sh' &&
    filePath !== 'compile.sh'
}

export function getEditorLanguage(filePath: string): string {
  const extension = filePath.split('.').pop()?.toLowerCase()
  const languages: Record<string, string> = {
    c: 'c', cpp: 'cpp', cs: 'csharp', css: 'css', go: 'go', h: 'c', hpp: 'cpp', html: 'html', java: 'java',
    js: 'javascript', jsx: 'javascript', json: 'json', md: 'markdown', php: 'php', py: 'python', rb: 'ruby',
    rs: 'rust', sql: 'sql', ts: 'typescript', tsx: 'typescript', xml: 'xml', yml: 'yaml', yaml: 'yaml',
  }
  return languages[extension || ''] || 'plaintext'
}

export const projectBytes = (files: ProjectFile[]) => files.reduce((sum, file) => sum + new Blob([file.content]).size, 0)

/* Mini-project workspace: images are stored as base64 data URLs alongside the source files
   (same limits as utils/judge0Project.js WORKSPACE_LIMITS on the server). */
export const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i
export const isAssetPath = (path: string) => IMAGE_EXT.test(path)
export const MAX_IMAGE_BYTES = 500 * 1024
export const WS_MAX_FILES = 120
export const WS_MAX_PROJECT_BYTES = 10 * 1024 * 1024
/** Stored size (data URLs count at their encoded length, as the server measures them). */
export const storedBytes = (files: ProjectFile[]) => files.reduce((sum, f) => sum + (isAssetPath(f.path) ? f.content.length : new Blob([f.content]).size), 0)
