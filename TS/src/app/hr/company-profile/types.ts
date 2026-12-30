import type { IconType } from 'react-icons'
import { FiBriefcase, FiClock, FiFacebook, FiHeart, FiInstagram, FiLinkedin, FiTrendingUp, FiTwitter, FiYoutube } from 'react-icons/fi'

export interface Highlights {
  employees: number; employeesTrend: string
  activeJobs: number; activeJobsTrend: string
  hiresMade: number; hiresMadeSub: string
  countries: number
  awardsWon: number; awardsWonSub: string
}
export interface Perk { icon: string; title: string; description: string }
export interface Department { name: string; count: number; percent: number }
export interface Place { name: string; type: string; isHQ: boolean }
export interface Contact { name: string; role: string; email: string; phone: string; avatarUrl: string }
export type Social = 'linkedin' | 'twitter' | 'facebook' | 'instagram' | 'youtube'

export interface CompanyProfile {
  name: string; tagline: string; verified: boolean
  logoUrl: string; heroImageUrl: string; cultureVideoUrl: string; cultureVideoDuration: string
  location: string; foundedYear: string; employeeCountRange: string; website: string
  industry: string; companyType: string; headquarters: string
  aboutText: string; mission: string; vision: string
  values: string // separated by commas
  cultureText: string
  highlights: Highlights
  cultureImages: string[]
  whyJoinPerks: Perk[]
  departments: Department[]
  locations: Place[]
  socialLinks: Record<Social, string>
  keyContacts: Contact[]
}

export const EMPTY_PROFILE: CompanyProfile = {
  name: '', tagline: '', verified: false,
  logoUrl: '', heroImageUrl: '', cultureVideoUrl: '', cultureVideoDuration: '',
  location: '', foundedYear: '', employeeCountRange: '', website: '',
  industry: '', companyType: '', headquarters: '',
  aboutText: '', mission: '', vision: '', values: '', cultureText: '',
  highlights: { employees: 0, employeesTrend: '', activeJobs: 0, activeJobsTrend: '', hiresMade: 0, hiresMadeSub: '', countries: 0, awardsWon: 0, awardsWonSub: '' },
  cultureImages: [], whyJoinPerks: [], departments: [], locations: [],
  socialLinks: { linkedin: '', twitter: '', facebook: '', instagram: '', youtube: '' },
  keyContacts: [],
}
export const withDefaults = (data: Partial<CompanyProfile>): CompanyProfile => ({
  ...EMPTY_PROFILE, ...data,
  highlights: { ...EMPTY_PROFILE.highlights, ...data.highlights },
  socialLinks: { ...EMPTY_PROFILE.socialLinks, ...data.socialLinks },
})

/** The parts of the edit form. */
export type Section = 'basics' | 'media' | 'about' | 'culture' | 'numbers' | 'places' | 'contacts'

export const PERK_ICONS: Record<string, { label: string; Icon: IconType }> = {
  briefcase: { label: 'Work', Icon: FiBriefcase },
  growth: { label: 'Growth', Icon: FiTrendingUp },
  clock: { label: 'Time', Icon: FiClock },
  heart: { label: 'Health', Icon: FiHeart },
}
export const SOCIALS: { key: Social; label: string; Icon: IconType }[] = [
  { key: 'linkedin', label: 'LinkedIn', Icon: FiLinkedin },
  { key: 'twitter', label: 'Twitter', Icon: FiTwitter },
  { key: 'facebook', label: 'Facebook', Icon: FiFacebook },
  { key: 'instagram', label: 'Instagram', Icon: FiInstagram },
  { key: 'youtube', label: 'YouTube', Icon: FiYoutube },
]

/** Links typed without "https://" would otherwise open a page on Eklav. */
export const webLink = (url: string) => (/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`)
export const splitValues = (values: string) => values.split(',').map(v => v.trim()).filter(Boolean)

/** What is still empty, and where to fill it in. */
export const missingParts = (p: CompanyProfile): { label: string; section: Section }[] => {
  const parts: [boolean, string, Section][] = [
    [!!p.logoUrl, 'Logo', 'media'],
    [!!p.heroImageUrl, 'Cover image', 'media'],
    [!!p.tagline, 'Tagline', 'basics'],
    [!!(p.industry && p.companyType && p.headquarters && p.foundedYear && p.employeeCountRange), 'Company details', 'basics'],
    [!!p.website, 'Website', 'basics'],
    [!!p.aboutText, 'Description', 'about'],
    [!!(p.mission && p.vision && p.values), 'Mission, vision and values', 'about'],
    [!!p.cultureVideoUrl, 'Video', 'media'],
    [p.cultureImages.length > 0, 'Photos', 'media'],
    [p.whyJoinPerks.length > 0, 'Benefits', 'culture'],
    [p.locations.length > 0, 'Locations', 'places'],
    [p.keyContacts.length > 0, 'Contact person', 'contacts'],
  ]
  return parts.filter(([done]) => !done).map(([, label, section]) => ({ label, section }))
}
export const PROFILE_PARTS = 12
