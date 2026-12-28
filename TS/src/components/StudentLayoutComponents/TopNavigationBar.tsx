import LogoBox from '@/components/LogoBox'
import TopNavbar from '@/components/TopNavbar'
import ProfileDropdown from '@/components/TopNavbar/components/ProfileDropdown'
import TopbarMenuToggler from '@/components/TopNavbar/components/TopbarMenuToggler'
import { Container } from 'react-bootstrap'
import { useLayoutContext } from '@/context/useLayoutContext'
import useTenant from '@/utils/tenant'
import eklavLogo from '@/assets/images/logo_black.png'
import eklavLogoLight from '@/assets/images/logo_white.png'

const TopNavigationBar = ({ role, onToggleMenu }: any) => {
  const { theme } = useLayoutContext()
  const tenant = useTenant()
  // On eklav.in the main logo is already Eklav's
  const isCollegeSite = !!tenant?.name && tenant.name.trim().toLowerCase() !== 'eklav'

  return (
    <TopNavbar>
      <Container fluid className="d-flex align-items-center justify-content-between px-3 px-md-4" style={{ height: 64 }}>
        {/* LEFT: Logo, with the college name on college sites */}
        <div className="d-flex align-items-center">
          <LogoBox height={36} width={140} role={role} tenant={tenant} showNameWithLogo />
        </div>

        {/* RIGHT: Menu + Profile (ALWAYS RIGHT) */}
        <div className="d-flex align-items-center ms-auto">
          {isCollegeSite && (
            <div className="d-none d-md-flex align-items-center gap-2 me-3 pe-3 border-end">
              <small className="text-body-secondary text-nowrap">Powered by</small>
              <img src={theme === 'dark' ? eklavLogoLight : eklavLogo} alt="Eklav" style={{ height: 26, width: 'auto', flexShrink: 0 }} />
            </div>
          )}
          <TopbarMenuToggler onToggleSidebar={onToggleMenu} />
          <ProfileDropdown className="ms-2" />
        </div>
      </Container>
    </TopNavbar>
  )
}

export default TopNavigationBar
