/* Video/audio between the students of one GD: a direct browser-to-browser
   (WebRTC) connection with every other student. The backend only passes the
   connection messages along (socket event "rtc:signal").
   For each pair, the student with the smaller user id starts the connection. */
import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'

type Signal = { kind: 'offer' | 'answer'; sdp: RTCSessionDescriptionInit } | { kind: 'ice'; candidate: RTCIceCandidateInit }
type Peer = { pc: RTCPeerConnection; queued: RTCIceCandidateInit[]; stream: MediaStream }

export function useGdCall(opts: {
  socket: Socket | null
  me: string | null
  peers: string[] // user ids of the other connected students
  iceServers: RTCIceServer[]
  localStream: MediaStream | null
}) {
  const { socket, me, peers, iceServers, localStream } = opts
  const map = useRef(new Map<string, Peer>())
  const [streams, setStreams] = useState<Record<string, MediaStream>>({})
  const [states, setStates] = useState<Record<string, RTCPeerConnectionState>>({})

  const drop = (id: string) => {
    const p = map.current.get(id)
    if (!p) return
    try { p.pc.close() } catch { /* already closed */ }
    map.current.delete(id)
    setStreams((s) => { const n = { ...s }; delete n[id]; return n })
    setStates((s) => { const n = { ...s }; delete n[id]; return n })
  }

  const send = (to: string, data: Signal) => socket?.emit('rtc:signal', { to, data })

  const ensure = (id: string): Peer => {
    const have = map.current.get(id)
    if (have) return have
    const pc = new RTCPeerConnection({ iceServers })
    const peer: Peer = { pc, queued: [], stream: new MediaStream() }
    map.current.set(id, peer)
    localStream?.getTracks().forEach((t) => pc.addTrack(t, localStream))
    pc.onicecandidate = (e) => { if (e.candidate) send(id, { kind: 'ice', candidate: e.candidate.toJSON() }) }
    pc.ontrack = (e) => {
      e.streams[0]?.getTracks().forEach((t) => { if (!peer.stream.getTracks().includes(t)) peer.stream.addTrack(t) })
      if (!e.streams[0] && !peer.stream.getTracks().includes(e.track)) peer.stream.addTrack(e.track)
      setStreams((s) => ({ ...s, [id]: peer.stream }))
    }
    pc.onconnectionstatechange = () => {
      setStates((s) => ({ ...s, [id]: pc.connectionState }))
      // a failed link is rebuilt by the starting side
      if (pc.connectionState === 'failed' && me && me < id) { drop(id); setTimeout(() => call(id), 500) }
    }
    return peer
  }

  const call = async (id: string) => {
    const { pc } = ensure(id)
    try {
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      send(id, { kind: 'offer', sdp: pc.localDescription!.toJSON() })
    } catch (e) { console.error('GD offer failed', e) }
  }

  // incoming connection messages
  useEffect(() => {
    if (!socket) return
    const onSignal = async ({ from, data }: { from: string; data: Signal }) => {
      try {
        if (data.kind === 'offer') {
          if (map.current.has(from) && map.current.get(from)!.pc.signalingState !== 'stable') drop(from)
          const p = ensure(from)
          await p.pc.setRemoteDescription(data.sdp)
          for (const c of p.queued.splice(0)) await p.pc.addIceCandidate(c).catch(() => {})
          const answer = await p.pc.createAnswer()
          await p.pc.setLocalDescription(answer)
          send(from, { kind: 'answer', sdp: p.pc.localDescription!.toJSON() })
        } else if (data.kind === 'answer') {
          const p = map.current.get(from)
          if (p && p.pc.signalingState === 'have-local-offer') {
            await p.pc.setRemoteDescription(data.sdp)
            for (const c of p.queued.splice(0)) await p.pc.addIceCandidate(c).catch(() => {})
          }
        } else if (data.kind === 'ice') {
          const p = map.current.get(from)
          if (!p) return
          if (p.pc.remoteDescription) await p.pc.addIceCandidate(data.candidate).catch(() => {})
          else p.queued.push(data.candidate)
        }
      } catch (e) { console.error('GD signal error', e) }
    }
    // someone reconnected or left: rebuild / remove that link
    const onBack = ({ userId }: { userId: string }) => { drop(userId); if (me && me < userId) setTimeout(() => call(userId), 400) }
    const onLeft = ({ userId }: { userId: string }) => drop(userId)
    socket.on('rtc:signal', onSignal)
    socket.on('gd:peer-back', onBack)
    socket.on('gd:peer-left', onLeft)
    return () => { socket.off('rtc:signal', onSignal); socket.off('gd:peer-back', onBack); socket.off('gd:peer-left', onLeft) }
  }, [socket, me, localStream, iceServers]) // eslint-disable-line react-hooks/exhaustive-deps

  // connect to every student in the room; drop those who are gone
  const peerKey = peers.slice().sort().join(',')
  useEffect(() => {
    if (!socket || !me || !localStream) return
    const want = new Set(peers)
    for (const id of [...map.current.keys()]) if (!want.has(id)) drop(id)
    for (const id of peers) if (!map.current.has(id) && me < id) call(id)
  }, [peerKey, socket, me, localStream]) // eslint-disable-line react-hooks/exhaustive-deps

  // close everything when leaving the GD
  useEffect(() => () => { for (const id of [...map.current.keys()]) drop(id) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { streams, states }
}
