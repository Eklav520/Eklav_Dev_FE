// Core-branch libraries (ECE, EEE, Mechanical, Civil).
// coreLibrary.json is the catalog (branch → books); the *Books.json files hold
// each book's content in the same shape as the Computer books, minus the ids,
// which are generated here. A book listed in two branches (e.g. Strength of
// Materials) has one content entry and one catalog entry per branch.
import coreLibrary from "./coreLibrary.json"
import eceBooks from "./eceBooks.json"
import eceEdcBook from "./ece-edcBook.json"
import eceElectronicCircuitsBook from "./ece-electronic-circuitsBook.json"
import eceMeasurementsInstrumentationBook from "./ece-measurements-instrumentationBook.json"
import eceCommunicationSystemsBook from "./ece-communication-systemsBook.json"
import eceExtendedCommunicationSystemsBook from "./ece-communication-systemsExtendedBook.json"
import eceSignalsSystemsBook from "./ece-signals-systemsBook.json"
import eceMpmcBook from "./ece-mpmcBook.json"
import eceEmwaBook from "./ece-emwaBook.json"
import eceDspBook from "./ece-dspBook.json"
import eceComputerNetworksBook from "./ece-computer-networksBook.json"
import eceMicrowaveBook from "./ece-microwaveBook.json"
import eeeBooks from "./eeeBooks.json"
import mechBooks from "./mechBooks.json"
import civilBooks from "./civilBooks.json"

export interface CoreCatalogBook {
  id: string
  title: string
  author: string
  category: string
}

export interface CoreBranch {
  id: string
  short: string
  name: string
  library: string
  books: CoreCatalogBook[]
}

export const coreBranches: CoreBranch[] = coreLibrary.branches

// Full EEE books, one file each (eee-*Book.json, control-systemsBook.json). Every file is
// picked up automatically and read as text, so an empty or half-written file is skipped
// instead of breaking the build. The file name decides the book (see pickCatalogBooks).
const eeeBookFiles: { file: string; size: number; data: Record<string, any> }[] = Object.entries(
  import.meta.glob(["./eee-*Book.json", "./control-systemsBook.json"], { query: "?raw", import: "default", eager: true }) as Record<string, string>,
).flatMap(([path, raw]) => {
  try {
    const data = raw.trim() ? JSON.parse(raw) : null
    return data && typeof data === "object" ? [{ file: path.replace(/^.*\//, ""), size: raw.length, data }] : []
  } catch {
    console.warn(`[books] ${path} is not valid JSON yet: skipped`)
    return []
  }
})

/** For each catalog book: the file named after it (`<id>Book.json`) supplies it, whatever id is
 *  written inside that file. Books without their own file use a file that holds that id, if any. */
function pickCatalogBooks(files: typeof eeeBookFiles, catalog: Record<string, any>) {
  const isBook = (b: any) => Array.isArray(b?.chapters) && b.chapters.length > 0
  const out: Record<string, any> = {}
  for (const id of Object.keys(catalog)) {
    const own = files.find((f) => f.file === `${id}Book.json`)
    const ownBook = own && (isBook(own.data[id]) ? own.data[id] : Object.values(own.data).find(isBook))
    if (ownBook) { out[id] = ownBook; continue }
    const holder = files.filter((f) => isBook(f.data[id])).sort((a, b) => b.size - a.size)[0]
    if (holder) out[id] = holder.data[id]
  }
  return out
}

const content: Record<string, any> = {
  ...Object.fromEntries(
    Object.entries(eceBooks).filter(
      ([id]) =>
        id !== "ece-edc" &&
        id !== "ece-electronic-circuits" &&
        id !== "ece-communication-systems" &&
        id !== "ece-mpmc" &&
        id !== "ece-emwa" &&
        id !== "ece-dsp" &&
        id !== "ece-computer-networks",
    ),
  ),
  ...eeeBooks,
  ...pickCatalogBooks(eeeBookFiles, eeeBooks),
  ...mechBooks,
  ...civilBooks,
  ...eceEdcBook,
  ...eceElectronicCircuitsBook,
  ...eceMeasurementsInstrumentationBook,
  ...eceCommunicationSystemsBook,
  ...eceExtendedCommunicationSystemsBook,
  ...eceSignalsSystemsBook,
  ...eceMpmcBook,
  ...eceEmwaBook,
  ...eceDspBook,
  ...eceComputerNetworksBook,
  ...eceMicrowaveBook,
}

/** Key used by the library and the reader for a core book. */
export const coreBookKey = (branchId: string, bookId: string) => `${branchId}/${bookId}`

const buildBook = (branch: CoreBranch, entry: CoreCatalogBook) => {
  const src = content[entry.id]
  if (!src) return null
  return {
    id: coreBookKey(branch.id, entry.id),
    title: entry.title,
    subtitle: src.subtitle,
    author: "Eklav Learning",
    reference: `${entry.title} — ${entry.author}`,
    exampleLabel: src.exampleLabel ?? "WORKED EXAMPLE",
    chapters: src.chapters.map((ch: any, ci: number) => ({
      ...ch,
      id: `${entry.id}-ch${ci + 1}`,
      pages: ch.pages.map((p: any, pi: number) => ({ ...p, id: `${entry.id}-ch${ci + 1}-p${pi + 1}` })),
    })),
    interviewQuestions: src.interviewQuestions ?? [],
  }
}

export const coreBooksMap: Record<string, any> = {}
for (const branch of coreBranches) {
  for (const entry of branch.books) {
    const book = buildBook(branch, entry)
    if (book) coreBooksMap[book.id] = book
  }
}
