/* Full college names for institute sites.

   New colleges do NOT go here: fill in "Full college name" in the admin's Institute Management.
   That name comes from the server and is used first. This list is only for colleges that have
   no full name saved yet, and for the two-line header layout (used while both names are the same).

   The site address keeps the short name (acem.eklav.in), but the header shows the full name.
   Key = the institute's short name / subdomain, in lowercase. A college that isn't listed here
   keeps showing its short name, as before.

   Header layout:
     - no "\n"  → one line, the first word in the theme colour:      Aditya College of Engineering
     - with "\n" → two lines, everything before "\n" in the theme colour (big),
                   the rest underneath (smaller):                       Christu Jyothi
                                                                        Institute of Technology & Science
   Other places (page text, alt text) always get the name on one line.  */
export const TENANT_FULL_NAMES: Record<string, string> = {
  acem: 'Aditya College of Engineering',
  cjits: 'Christu Jyothi\nInstitute of Technology & Science',
  sjcet: 'St.Johns College of Engineering',
}

const oneLine = (text: string) => text.split('\n').map(s => s.trim()).filter(Boolean).join(' ')

/** The full name of a tenant: the one saved on the server, else the one listed above (may contain "\n"), else ''. */
const fullNameOf = (shortName?: string | null, hostname?: string, savedName?: string | null): string => {
  const name = (shortName || '').trim()
  const sub = (hostname || '').toLowerCase().split('.')[0]
  const listed = TENANT_FULL_NAMES[name.toLowerCase()] || (sub && TENANT_FULL_NAMES[sub]) || ''
  const saved = (savedName || '').trim()
  return saved && saved !== oneLine(listed) ? saved : listed
}

/** The name to show for a tenant, on one line: its full name, or the short name when it has none. */
export const tenantDisplayName = (shortName?: string | null, hostname?: string, savedName?: string | null): string =>
  oneLine(fullNameOf(shortName, hostname, savedName)) || (shortName || '').trim()

/** The header lines for a tenant: ["Christu Jyothi", "Institute of Technology & Science"] when the name has a "\n", else []. */
export const tenantNameLines = (shortName?: string | null, hostname?: string, savedName?: string | null): string[] => {
  const lines = fullNameOf(shortName, hostname, savedName).split('\n').map(s => s.trim()).filter(Boolean)
  return lines.length > 1 ? lines : []
}
