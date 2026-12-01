import { useEffect } from 'react'

// Page-level SEO: title, description, canonical URL, Open Graph / Twitter tags and (for utility
// pages) noindex. Sets the tags in <head> directly — index.html already has a default <title>, so
// rendering a second <title> could leave the default one in effect. Defaults come back on unmount.
//
//   <SEO title="Privacy Policy – Eklav" description="…" path="/privacy-policy" />
//   <SEO title="Reset your password – Eklav" description="…" path="/auth/forgot-password" noindex />

export const SITE_URL = 'https://www.eklav.in'
export const DEFAULT_SEO = {
  title: 'Eklav – AI-Powered Learning & Placement Preparation',
  description: 'Eklav helps students prepare for placements with aptitude practice, coding challenges, English communication and AI-powered mock interviews.',
}

interface SEOProps {
  title: string
  description: string
  path: string          // the page's own route, e.g. "/privacy-policy"
  noindex?: boolean     // keep utility pages (password reset, invites…) out of search results
  image?: string        // social share image (absolute URL or a path on this site)
}

function setMeta(attr: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (content == null) { el?.remove(); return }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (href == null) { el?.remove(); return }
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

function apply({ title, description, url, noindex, image }: { title: string; description: string; url: string | null; noindex?: boolean; image?: string }) {
  document.title = title
  setMeta('name', 'description', description)
  setMeta('name', 'robots', noindex ? 'noindex, nofollow' : null)
  setCanonical(noindex ? null : url)
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:site_name', 'Eklav')
  setMeta('property', 'og:url', url)
  setMeta('property', 'og:image', image || null)
  setMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary')
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
}

const SEO = ({ title, description, path, noindex, image }: SEOProps) => {
  useEffect(() => {
    const url = `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
    const img = image ? (image.startsWith('http') ? image : `${SITE_URL}${image}`) : undefined
    apply({ title, description, url, noindex, image: img })
    // Leaving the page: back to the site defaults (so app pages don't keep this page's title)
    return () => apply({ ...DEFAULT_SEO, url: null })
  }, [title, description, path, noindex, image])
  return null
}

export default SEO
