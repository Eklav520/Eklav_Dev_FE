import logo from '@/assets/images/logo_black.png'
import logoLight from '@/assets/images/logo_white.png'
import { Link } from 'react-router-dom'
import useTenant from '@/utils/tenant'
import { useLayoutContext } from '@/context/useLayoutContext'

interface Tenant {
  name?: string
  logo?: string
  themeColor?: string
  displayName?: string
  nameLines?: string[]
  address?: string
}

interface LogoBoxProps {
  height?: number
  width?: number
  role?: string | { role?: string }
  tenant?: Tenant | null
  alwaysDark?: boolean  // force white logo — use when nav background is always dark
  showNameWithLogo?: boolean  // a college with its own logo also shows its name beside it
  showAddress?: boolean       // the college address under its name (site header)
}

const LogoBox = ({ height, width, role, tenant: tenantProp, alwaysDark = false, showNameWithLogo = false, showAddress = false }: LogoBoxProps) => {

  const tenantContext = useTenant()
  const tenant = tenantProp || tenantContext

  const { theme } = useLayoutContext()
  const isDark = alwaysDark || theme === 'dark'

  // 🔹 Normalize role
  const normalizedRole =
    typeof role === 'string'
      ? role.toLowerCase()
      : typeof role === 'object' && role?.role
        ? role.role.toLowerCase()
        : ''

  // 🔹 Route based on role
  const getDashboardLink = () => {
    switch (normalizedRole) {
      case 'student':
        return '/student/dashboard'
      case 'admin':
      case 'instructor':
        return '/eklavadmin/dashboard'
      default:
        return '/'
    }
  }

  // 🔹 Tenant values
  const tenantName = tenant?.name?.trim() || "Eklav"
  const tenantLogo = tenant?.logo
  const themeColor = tenant?.themeColor || "#ff6b00"

  const isDefaultEklav = tenantName.toLowerCase() === "eklav"

  // 🔹 Safe name split — preserve the tenant name's casing as stored in the
  // DB (only the very first letter is forced uppercase for the brand mark).
  const firstPart =
    tenantName.length > 1
      ? tenantName.charAt(0).toUpperCase() + tenantName.charAt(1)
      : tenantName.charAt(0).toUpperCase()

  const restPart = tenantName.slice(2)

  // A full college name (constants/tenantNames.ts) shows its first word in the theme colour
  const fullName = tenant?.displayName?.trim()
  const hasFullName = !!fullName && fullName.toLowerCase() !== tenantName.toLowerCase()
  const [fullFirst, ...fullRest] = (fullName || '').split(/\s+/)

  return (
    <Link
      className="navbar-brand d-flex align-items-center gap-1"
      style={{
        overflow: "visible",
        maxWidth: "none",
        flexShrink: 0
      }}
      to={getDashboardLink()}
    >

      {/* DEFAULT EKLAV — pick logo by current theme */}
      {isDefaultEklav && (
        <img
          height={height}
          width={width}
          className="navbar-brand-item w-auto"
          src={isDark ? logoLight : logo}
          alt="Eklav"
        />
      )}

      {/* TENANT CUSTOM LOGO */}
      {!isDefaultEklav && tenantLogo && (
        <img
          height={height}
          width={width}
          className="navbar-brand-item w-auto logo-box-tenant-logo"
          style={showAddress ? { height: "52px" } : undefined}
          src={tenantLogo}
          alt={tenant?.displayName || tenantName}
        />
      )}

      {/* TENANT NAME — on its own when there's no logo, or beside the logo when asked; color adapts to theme */}
      {!isDefaultEklav && (!tenantLogo || showNameWithLogo) && (
        <span style={{ display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 0, marginLeft: tenantLogo ? "10px" : 0 }}>
        <span
          style={{
            fontSize: "22px",
            fontWeight: "800",
            letterSpacing: "1px",
            display: "flex",
            alignItems: "center",
            whiteSpace: "nowrap"
          }}
        >
          {tenant?.nameLines && tenant.nameLines.length > 1 ? (
            /* two-line name: the first line highlighted, the rest underneath */
            <span title={fullName} style={{ display: "flex", flexDirection: "column", lineHeight: 1.05 }}>
              <span style={{ color: themeColor, fontSize: "clamp(19px, 2.05vw, 26px)", fontWeight: 900, letterSpacing: "1px", textTransform: "uppercase", lineHeight: 1 }}>{tenant.nameLines[0]}</span>
              <span style={{ color: isDark ? "rgba(255,255,255,.9)" : "#374151", fontSize: "clamp(10px, .9vw, 12.5px)", fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", marginTop: "4px" }}>{tenant.nameLines.slice(1).join(" ")}</span>
            </span>
          ) : hasFullName ? (
            <span title={fullName} style={{ letterSpacing: ".3px", display: "flex", alignItems: "baseline", gap: ".3em" }}>
              <span style={{ color: themeColor, fontSize: "clamp(18px, 2vw, 27px)", lineHeight: 1.1 }}>{fullFirst}</span>
              {fullRest.length > 0 && <span style={{ color: isDark ? "#fff" : "#000", fontSize: "clamp(14px, 1.45vw, 19px)", fontWeight: 700, lineHeight: 1.1 }}>{fullRest.join(" ")}</span>}
            </span>
          ) : (
            <>
              <span style={{ color: themeColor, marginRight: "2px" }}>
                {firstPart}
              </span>
              <span style={{ color: isDark ? "#fff" : "#000" }}>
                {restPart}
              </span>
            </>
          )}
        </span>
        {showAddress && tenant?.address?.trim() && (
          <span className="logo-box-address" title={tenant.address} style={{ fontSize: "12px", fontWeight: 500, letterSpacing: ".2px", lineHeight: 1.3, marginTop: "2px", color: isDark ? "rgba(255,255,255,.62)" : "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "min(52vw, 520px)" }}>
            {tenant.address.trim()}
          </span>
        )}
        </span>
      )}
    </Link>
  )
}

export default LogoBox