/* Which site the dashboards behave as.

   On a college subdomain (e.g. brainovision.eklav.in) the student / institute dashboards show that
   college's menus (My Colleges → College Labs, Placement Details…). On the main site (eklav.in) and,
   by default, on localhost they show the main-site menus instead.

   For local testing as a college, set in TS/.env (local only — never on the live build):
     VITE_LOCAL_TENANT_DOMAIN=brainovision.eklav.in
   Then on localhost / 127.0.0.1 the dashboards act exactly as if opened on that college domain.
   Leave it empty to keep localhost behaving like the main site. Restart `npm run dev` after changing it. */

const LOCAL_HOSTS = ['localhost', '127.0.0.1']
const MAIN_HOSTS = ['eklav.in', 'www.eklav.in']

export const getTenantHostname = (): string => {
  const real = (window.location.hostname || '').split(':')[0].toLowerCase()
  const override = String(import.meta.env.VITE_LOCAL_TENANT_DOMAIN || '').trim().toLowerCase()
  return LOCAL_HOSTS.includes(real) && override ? override : real
}

export const isMainSiteHost = (host: string = getTenantHostname()): boolean =>
  MAIN_HOSTS.includes(host) || LOCAL_HOSTS.includes(host)
