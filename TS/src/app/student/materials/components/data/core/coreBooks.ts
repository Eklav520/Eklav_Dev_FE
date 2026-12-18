// Core-branch libraries (ECE, EEE, Mechanical, Civil).
// coreLibrary.json is the catalog (branch → books); the *Books.json files hold
// each book's content in the same shape as the Computer books, minus the ids,
// which are generated here. A book listed in two branches (e.g. Strength of
// Materials) has one content entry and one catalog entry per branch.
import coreLibrary from "./coreLibrary.json"
import eceBooks from "./eceBooks.json"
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

const content: Record<string, any> = { ...eceBooks, ...eeeBooks, ...mechBooks, ...civilBooks }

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
