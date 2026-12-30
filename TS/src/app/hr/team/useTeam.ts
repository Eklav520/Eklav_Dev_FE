import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuthContext } from '@/context/useAuthContext'
import type { Invite } from './MemberForm'
import { inviteLink, type Activity, type Interview, type Member, type MemberStatus } from './types'

/** The team with their interviews and changes, and what HR can do to a member. Used by Team and Settings. */
export const useTeam = (activityLimit = 20) => {
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const { user } = useAuthContext()
  const token = (user as any)?.token as string

  const [members, setMembers] = useState<Member[]>([])
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [invite, setInvite] = useState<Invite | null>(null)

  const fetchAll = useCallback(() => {
    if (!token) return
    const get = (path: string) => fetch(`${baseURL}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
    // The page still works without the interviews or the activity.
    Promise.all([get('/team-members'), get('/interviews').catch(() => []), get(`/team-activity?limit=${activityLimit}`).catch(() => [])])
      .then(([m, i, a]) => { setMembers(m); setInterviews(i); setActivity(a); setFailed(false) })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [baseURL, token, activityLimit])
  useEffect(fetchAll, [fetchAll])

  const byMember = useMemo(() => {
    const map = new Map<string, Interview[]>()
    interviews.forEach(i => new Set((i.interviewers || []).map(p => p.teamMemberId)).forEach(id => {
      if (id) map.set(id, [...(map.get(id) || []), i])
    }))
    return map
  }, [interviews])

  const send = async (path: string, method: string, message: string, body?: object) => {
    setError('')
    setBusy(true)
    try {
      const res = await fetch(`${baseURL}/team-members/${path}`, {
        method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
      })
      if (!res.ok) throw new Error()
      const reply = await res.json()
      fetchAll()
      return reply
    } catch {
      setError(message)
      return null
    } finally {
      setBusy(false)
    }
  }
  const setStatus = (m: Member, status: MemberStatus) =>
    send(m._id, 'PUT', `Could not turn ${status === 'Active' ? 'on' : 'off'} access for ${m.name}. Try again.`, { status })
  const setLevel = (m: Member, permissionLevel: string) =>
    send(m._id, 'PUT', `Could not change the access level of ${m.name}. Try again.`, { permissionLevel })
  const remove = (m: Member) => send(m._id, 'DELETE', `Could not remove ${m.name}. Try again.`)
  const resend = async (m: Member) => {
    const reply = await send(`${m._id}/resend-invite`, 'POST', `Could not send a new invitation to ${m.name}. Try again.`)
    if (reply) setInvite({ name: m.name, email: m.email, link: reply.inviteLink, emailSent: reply.emailSent })
  }
  const shareLink = (m: Member) => setInvite({ name: m.name, email: m.email, link: inviteLink(m) })

  return {
    baseURL, token, members, activity, byMember, loading, failed, error, busy, invite,
    setInvite, setError, fetchAll, setStatus, setLevel, remove, resend, shareLink,
  }
}
