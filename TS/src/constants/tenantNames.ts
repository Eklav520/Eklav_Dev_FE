/* Full college names for institute sites.

   The site address keeps the short name (acem.eklav.in), but the header shows the full name.
   Key = the institute's short name / subdomain, in lowercase. A college that isn't listed here
   keeps showing its short name, as before.

   To add a college: add one line, e.g.  vit: 'Vignan Institute of Technology',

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

/** The listed name for a tenant as written above (may contain "\n"), or '' when it isn't listed. */
const listedName = (shortName?: string | null, hostname?: string): string => {
  const name = (shortName || '').trim()
  const sub = (hostname || '').toLowerCase().split('.')[0]
  return TENANT_FULL_NAMES[name.toLowerCase()] || (sub && TENANT_FULL_NAMES[sub]) || ''
}

/** The name to show for a tenant, on one line: its full name if listed above, otherwise the short name as stored. */
export const tenantDisplayName = (shortName?: string | null, hostname?: string): string =>
  listedName(shortName, hostname).split('\n').map(s => s.trim()).filter(Boolean).join(' ') || (shortName || '').trim()

/** The header lines for a tenant: ["Christu Jyothi", "Institute of Technology & Science"] when the name has a "\n", else []. */
export const tenantNameLines = (shortName?: string | null, hostname?: string): string[] => {
  const lines = listedName(shortName, hostname).split('\n').map(s => s.trim()).filter(Boolean)
  return lines.length > 1 ? lines : []
}
