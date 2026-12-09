/* Full college names for institute sites.

   The site address keeps the short name (acem.eklav.in), but the header shows the full name.
   Key = the institute's short name / subdomain, in lowercase. A college that isn't listed here
   keeps showing its short name, as before.

   To add a college: add one line, e.g.  vit: 'Vignan Institute of Technology',  */
export const TENANT_FULL_NAMES: Record<string, string> = {
  acem: 'Aditya College of Engineering',
}

/** The name to show for a tenant: its full name if listed above, otherwise the short name as stored. */
export const tenantDisplayName = (shortName?: string | null, hostname?: string): string => {
  const name = (shortName || '').trim()
  const byName = TENANT_FULL_NAMES[name.toLowerCase()]
  if (byName) return byName
  const sub = (hostname || '').toLowerCase().split('.')[0]
  return (sub && TENANT_FULL_NAMES[sub]) || name
}
