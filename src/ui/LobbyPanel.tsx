import { useEffect, useRef, useState } from 'react'
import type { Difficulty } from '../engine'
import type { Lang } from '../i18n'
import { t } from '../i18n'
import type { Seat } from '../engine'
import {
  createLobbyRoom,
  fillOpenWithAi,
  getLobbyRoom,
  joinLobbyRoom,
  setSeatReady,
  spectateLobby,
  startLobbyDeal,
  type LobbyRoom,
} from '../match'
import { DdzNetClient, type NetLobbyRoom } from '../match/netClient'

interface Props {
  lang: Lang
  playerName: string
  difficulty: Difficulty
  onClose: () => void
  onStarted: (info: {
    code: string
    seed: number
    remote?: {
      client: DdzNetClient
      role: 'host' | 'guest'
      seat: Seat
      code: string
    }
  }) => void
}

function clientId(): string {
  const key = 'ddz-client-id'
  try {
    const existing = localStorage.getItem(key)
    if (existing) return existing
    const id = `c-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(key, id)
    return id
  } catch {
    return `c-${Math.random().toString(36).slice(2, 10)}`
  }
}

export function LobbyPanel({ lang, playerName, difficulty, onClose, onStarted }: Props) {
  const [mode, setMode] = useState<'local' | 'ws'>('ws')
  const [room, setRoom] = useState<LobbyRoom | NetLobbyRoom | null>(null)
  const [joinCode, setJoinCode] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [spectateDump, setSpectateDump] = useState<string | null>(null)
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'ok' | 'fail'>('idle')
  const net = useRef<DdzNetClient | null>(null)
  const handedOff = useRef(false)
  const me = clientId()

  useEffect(() => {
    return () => {
      // App owns the socket after Start; only close if we never handed off
      if (!handedOff.current) net.current?.close()
    }
  }, [])

  function snapshotLocal(r: LobbyRoom | null): LobbyRoom | null {
    if (!r) return null
    return {
      ...r,
      seats: r.seats.map((s) => ({ ...s })) as LobbyRoom['seats'],
    }
  }

  async function ensureWs(): Promise<DdzNetClient> {
    if (net.current?.ws && net.current.ws.readyState === WebSocket.OPEN) return net.current
    const c = new DdzNetClient()
    setWsStatus('connecting')
    try {
      await c.connect(me)
      setWsStatus('ok')
      c.onMessage((msg) => {
        if (msg.type === 'lobby') setRoom(msg.room)
        if (msg.type === 'start') {
          setRoom(msg.room)
          const seatIdx = msg.room.seats.findIndex((s) => s.clientId === me)
          const isHost = msg.room.hostClientId === me
          handedOff.current = true
          onStarted({
            code: msg.room.code,
            seed: msg.seed ?? Date.now() >>> 0,
            remote: {
              client: c,
              role: isHost ? 'host' : 'guest',
              seat: (seatIdx >= 0 ? seatIdx : 0) as Seat,
              code: msg.room.code,
            },
          })
        }
        if (msg.type === 'state' || msg.type === 'resync') {
          const wire = msg.wire as { phase?: string; turn?: number; multiplier?: number } | null
          if (wire?.phase != null) {
            setNote(
              lang === 'zh'
                ? `同步 · ${wire.phase} · 座位 ${wire.turn} · ×${wire.multiplier ?? '?'}`
                : `Sync · ${wire.phase} · seat ${wire.turn} · ×${wire.multiplier ?? '?'}`,
            )
          }
        }
        if (msg.type === 'error') setNote(msg.error)
      })
      net.current = c
      return c
    } catch (e) {
      setWsStatus('fail')
      setNote(
        lang === 'zh'
          ? '无法连接 ws://127.0.0.1:4174 — 请先 npm run ws'
          : 'Cannot reach ws://127.0.0.1:4174 — run npm run ws',
      )
      throw e
    }
  }

  async function onCreate() {
    if (mode === 'ws') {
      try {
        const c = await ensureWs()
        c.send({ type: 'create', name: playerName || t('you', lang), difficulty })
      } catch {
        /* note set */
      }
      return
    }
    const r = createLobbyRoom(me, playerName || t('you', lang), difficulty)
    setRoom(snapshotLocal(r))
    setNote(lang === 'zh' ? `房间 ${r.code}` : `Room ${r.code}`)
  }

  async function onJoin() {
    if (mode === 'ws') {
      try {
        const c = await ensureWs()
        c.send({
          type: 'join',
          code: joinCode.trim().toUpperCase(),
          name: playerName || t('you', lang),
        })
      } catch {
        /* note set */
      }
      return
    }
    const res = joinLobbyRoom(joinCode.trim().toUpperCase(), me, playerName || t('you', lang))
    if ('error' in res) {
      setNote(res.error)
      return
    }
    setRoom(snapshotLocal(res.room))
    setNote(lang === 'zh' ? `已加入座位 ${res.seat}` : `Joined seat ${res.seat}`)
  }

  async function onReady() {
    if (!room) return
    if (mode === 'ws') {
      net.current?.send({ type: 'ready', ready: true })
      return
    }
    setSeatReady(room.code, me, true)
    setRoom(snapshotLocal(getLobbyRoom(room.code)))
  }

  async function onFillAi() {
    if (!room) return
    if (mode === 'ws') {
      net.current?.send({ type: 'fill_ai' })
      return
    }
    const next = fillOpenWithAi(room.code)
    setRoom(snapshotLocal(next))
  }

  async function onStart() {
    if (!room) return
    if (mode === 'ws') {
      net.current?.send({ type: 'start', seed: undefined })
      return
    }
    const res = startLobbyDeal(room.code)
    if ('error' in res) {
      setNote(res.error)
      return
    }
    onStarted({ code: res.room.code, seed: res.state.dealSeed })
  }

  function onSpectate() {
    if (mode === 'ws') {
      setNote(lang === 'zh' ? '旁观请用重连快照（WS）' : 'Use reconnect resync on WS')
      return
    }
    const code = (room?.code || joinCode).trim().toUpperCase()
    const view = spectateLobby(code)
    if ('error' in view) {
      setNote(view.error)
      return
    }
    setSpectateDump(
      JSON.stringify(
        {
          mode: view.mode,
          phase: view.phase,
          turn: view.turn,
          seats: view.seats,
          dealSeed: view.dealSeed,
        },
        null,
        2,
      ),
    )
  }

  async function onReconnect() {
    if (mode !== 'ws' || !joinCode.trim()) return
    try {
      const c = await ensureWs()
      c.send({ type: 'reconnect', code: joinCode.trim().toUpperCase(), token: c.token })
      setNote(lang === 'zh' ? '已请求重连' : 'Reconnect requested')
    } catch {
      /* note set */
    }
  }

  return (
    <div className="lobby-panel" data-testid="lobby-panel">
      <h2>{lang === 'zh' ? '联机大厅' : 'Lobby'}</h2>
      <p className="muted">
        {lang === 'zh'
          ? '默认连本地 WebSocket 主机（npm run ws · :4174）；也可切内存模拟。'
          : 'Default: local WS host (npm run ws · :4174); or in-memory mock.'}
      </p>
      <div className="settings-actions">
        <button
          type="button"
          className={mode === 'ws' ? 'primary' : 'secondary'}
          onClick={() => {
            setRoom(null)
            setNote(null)
            setMode('ws')
          }}
          data-testid="lobby-mode-ws"
        >
          WebSocket
        </button>
        <button
          type="button"
          className={mode === 'local' ? 'primary' : 'secondary'}
          onClick={() => {
            setRoom(null)
            setNote(null)
            setMode('local')
          }}
          data-testid="lobby-mode-local"
        >
          {lang === 'zh' ? '内存模拟' : 'In-memory'}
        </button>
        {mode === 'ws' && (
          <span className="muted" data-testid="ws-status">
            {wsStatus === 'ok'
              ? 'WS · ok'
              : wsStatus === 'connecting'
                ? 'WS · …'
                : wsStatus === 'fail'
                  ? 'WS · fail'
                  : 'WS · idle'}
          </span>
        )}
      </div>
      {!room && (
        <div className="settings-actions">
          <button type="button" className="primary" onClick={() => void onCreate()}>
            {lang === 'zh' ? '创建房间' : 'Create room'}
          </button>
          <label className="field">
            <span>{lang === 'zh' ? '房间码' : 'Room code'}</span>
            <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="secondary" onClick={() => void onJoin()}>
            {lang === 'zh' ? '加入' : 'Join'}
          </button>
          {mode === 'ws' && (
            <button type="button" className="ghost" onClick={() => void onReconnect()}>
              {lang === 'zh' ? '重连' : 'Reconnect'}
            </button>
          )}
        </div>
      )}
      {room && (
        <>
          <p>
            <strong>{lang === 'zh' ? '房间' : 'Room'}</strong> {room.code}
          </p>
          <ul className="lobby-seats">
            {room.seats.map((s, i) => (
              <li key={i}>
                {i}: {s.kind} {s.name || '—'} {s.ready ? '✓' : '…'}
              </li>
            ))}
          </ul>
          <div className="settings-actions">
            <button type="button" className="secondary" onClick={() => void onReady()}>
              {lang === 'zh' ? '准备' : 'Ready'}
            </button>
            <button type="button" className="secondary" onClick={() => void onFillAi()}>
              {lang === 'zh' ? '空位填电脑' : 'Fill AI'}
            </button>
            <button type="button" className="primary" onClick={() => void onStart()}>
              {lang === 'zh' ? '开局' : 'Start'}
            </button>
            <button type="button" className="ghost" onClick={onSpectate}>
              {lang === 'zh' ? '旁观快照' : 'Spectate'}
            </button>
          </div>
        </>
      )}
      {note && <p className="hint-note">{note}</p>}
      {spectateDump && <pre className="lobby-spec">{spectateDump}</pre>}
      <div className="settings-actions">
        <button type="button" className="ghost" onClick={onClose}>
          {t('close', lang)}
        </button>
      </div>
    </div>
  )
}
