import { useLayoutContext } from '@/context/useLayoutContext'
import type { LayoutState } from '@/types/context'

import { useEffect, useState, type ReactNode } from 'react'
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
} from 'react-bootstrap'
import {
  BsBoxArrowRight,
  BsChevronRight,
  BsCircleHalf,
  BsMoonStarsFill,
  BsPerson,
  BsQuestionCircle,
  BsStar,
  BsStarFill,
  BsStarHalf,
  BsSunFill,
} from 'react-icons/bs'

import { toSentenceCase } from '@/utils/change-casing'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { useAuthContext } from '@/context/useAuthContext'
import './ProfileDropdown.css'

/** First letters of the first and last name: "Asha Rao" is AR */
const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] || 'U') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

/** The photo, or the initials when there is none or it cannot be loaded */
const Avatar = ({ name, photo, large = false }: { name: string; photo: string | null; large?: boolean }) => {
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <span className={clsx('profile-avatar', { 'profile-avatar-lg': large })}>
      {photo && failed !== photo ? <img src={photo} alt="" onError={() => setFailed(photo)} /> : initialsOf(name)}
    </span>
  )
}

const ProfileDropdown = ({ className }: { className: string }) => {
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const { changeTheme, theme } = useLayoutContext()
  const { user, removeSession } = useAuthContext()
  const token = user?.token

  const [name, setName] = useState('Guest')
  const [email, setEmail] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [rating, setRating] = useState(0)
  const [totalRatings, setTotalRatings] = useState(0)

  type ThemeModeType = {
    theme: LayoutState['theme']
    icon: ReactNode
  }

  const themeModes: ThemeModeType[] = [
    { theme: 'light', icon: <BsSunFill /> },
    { theme: 'dark', icon: <BsMoonStarsFill /> },
    { theme: 'auto', icon: <BsCircleHalf /> },
  ]

  const calculateAverageRating = (feedback: any[]) => {
    const ratings = feedback
      .filter((f) => typeof f.rating === 'number')
      .map((f) => f.rating)

    if (!ratings.length) return 0
    return Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
  }

  const renderStars = (value: number) => {
    const stars = []
    const full = Math.floor(value)
    const half = value % 1 >= 0.5

    for (let i = 0; i < full; i++)
      stars.push(<BsStarFill key={i} size={12} className="text-warning" />)

    if (half)
      stars.push(<BsStarHalf key="half" size={12} className="text-warning" />)

    while (stars.length < 5)
      stars.push(
        <BsStar key={`e-${stars.length}`} size={12} className="text-warning" />
      )

    return stars
  }

  useEffect(() => {
    if (theme !== 'dark') changeTheme('dark')
    if (!token) return

    fetch(`${baseURL}/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((profile) => {
        setName(profile.fullName || 'Guest')
        setEmail(profile.email || '')

        if (profile.profileImage) {
          let path = profile.profileImage.replace(/\\/g, '/')
          if (path.startsWith('/')) path = path.substring(1)
          if (!path.startsWith('uploads/')) path = `uploads/${path}`
          setAvatarUrl(`${baseURL}/${path}`)
        } else {
          setAvatarUrl(null)
        }

        if (Array.isArray(profile.feedback)) {
          setRating(calculateAverageRating(profile.feedback))
          setTotalRatings(profile.feedback.filter((f: any) => f.rating).length)
        }
      })
      .catch(console.error)
  }, [token])

  return (
    <Dropdown align="end" className={className}>
      <DropdownToggle as="a" className="profile-toggle p-0 arrow-none" id="profileDropdown" role="button" aria-label="Your account">
        <Avatar name={name} photo={avatarUrl} />
      </DropdownToggle>

      <DropdownMenu className="profile-menu shadow-lg">
        <div className="profile-head">
          <Avatar name={name} photo={avatarUrl} large />
          <div className="profile-who">
            <div className="profile-name" title={name}>{name}</div>
            <div className="profile-email" title={email}>{email}</div>
            {totalRatings > 0 && (
              <div className="d-flex align-items-center mt-1">
                {renderStars(rating)}
                <small className="ms-1">{rating}</small>
              </div>
            )}
          </div>
        </div>

        <div className="profile-links">
          <DropdownItem as={Link} to="/student/edit-profile" className="profile-link">
            <BsPerson className="profile-icon" /> Edit Profile <BsChevronRight className="profile-go" />
          </DropdownItem>
          <DropdownItem as={Link} to="/help/center" className="profile-link">
            <BsQuestionCircle className="profile-icon" /> Help <BsChevronRight className="profile-go" />
          </DropdownItem>
        </div>

        <div className="profile-themes" role="group" aria-label="Theme">
          {themeModes.map((m) => (
            <button
              key={m.theme}
              type="button"
              onClick={() => changeTheme(m.theme)}
              aria-pressed={theme === m.theme}
              className={clsx('profile-theme', { active: theme === m.theme })}
            >
              {m.icon} {toSentenceCase(m.theme)}
            </button>
          ))}
        </div>

        <div className="profile-links profile-out">
          <DropdownItem as="button" type="button" onClick={removeSession} className="profile-link profile-signout">
            <BsBoxArrowRight className="profile-icon" /> Sign Out
          </DropdownItem>
        </div>
      </DropdownMenu>
    </Dropdown>
  )
}

export default ProfileDropdown
