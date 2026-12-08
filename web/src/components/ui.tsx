import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { isMuted, setMuted } from '../lib/sound'
import { speak, stopSpeaking, ttsSupported } from '../lib/tts'
import { useSession } from '../lib/session'
import { Mascot } from './art'

/** Fortschrittsleiste der Stufen (100 XP je Stufe). */
export function XpBar({ xp, rank, inRank, perRank }: { xp: number; rank: number; inRank: number; perRank: number }) {
  return (
    <div className="flex min-w-[150px] items-center gap-2" title={`${xp} Punkte`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sun font-display text-base font-bold text-navy shadow-pop">
        {rank}
      </span>
      <div className="flex-1">
        <div className="flex justify-between text-xs font-bold text-cream/90">
          <span>Stufe {rank}</span>
          <span>{xp} XP</span>
        </div>
        <div className="mt-0.5 h-3 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-valuenow={inRank} aria-valuemin={0} aria-valuemax={perRank}>
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-sun to-orange"
            animate={{ width: `${Math.max(4, (inRank / perRank) * 100)}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          />
        </div>
      </div>
    </div>
  )
}

export function SoundToggle() {
  const [muted, setM] = useState(isMuted())
  return (
    <button
      type="button"
      className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-2xl hover:bg-white/25"
      aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
      onClick={() => {
        setMuted(!muted)
        setM(!muted)
      }}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  )
}

/** Kopfzeile mit Team, XP-Leiste und Tonschalter. */
export function TopBar({ back }: { back?: string }) {
  const { me, session } = useSession()
  return (
    <header className="sticky top-0 z-30 bg-navy text-cream shadow-card">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-3 py-2 sm:px-5">
        {back ? (
          <Link to={back} className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/15 text-2xl hover:bg-white/25" aria-label="Zurück">
            ←
          </Link>
        ) : (
          <Link to="/" className="shrink-0" aria-label="Startseite">
            <Mascot size={44} />
          </Link>
        )}
        <Link to={session ? '/play' : '/'} className="hidden font-display text-xl font-semibold sm:block">
          Demokratie-Atlas
        </Link>
        <div className="ml-auto flex items-center gap-3">
          {me && (
            <>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="grid h-10 w-10 place-items-center rounded-full text-2xl" style={{ background: me.team.color }}>
                  {me.team.avatar}
                </span>
                <span className="font-display text-base font-medium">{me.team.nickname}</span>
              </div>
              <XpBar xp={me.progress.xp} rank={me.progress.rank} inRank={me.progress.xp_in_rank} perRank={me.progress.xp_per_rank} />
            </>
          )}
          <SoundToggle />
        </div>
      </div>
    </header>
  )
}

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <main className={`mx-auto w-full px-3 pb-24 pt-5 sm:px-5 ${wide ? 'max-w-6xl' : 'max-w-5xl'}`}>{children}</main>
}

/** Vorlese-Knopf (Browser-Sprachausgabe, lokal). */
export function SpeakButton({ text, label = 'Vorlesen' }: { text: string; label?: string }) {
  const [on, setOn] = useState(false)
  useEffect(() => () => stopSpeaking(), [])
  if (!ttsSupported) return null
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm !min-h-[56px] gap-2"
      aria-label={label}
      onClick={() => {
        if (on) {
          stopSpeaking()
          setOn(false)
        } else {
          setOn(true)
          speak(text, () => setOn(false))
        }
      }}
    >
      <span className="text-2xl">{on ? '⏹️' : '🔈'}</span>
      <span>{on ? 'Stopp' : label}</span>
    </button>
  )
}

export function Spinner({ label = 'Lädt …' }: { label?: string }) {
  return (
    <div className="grid place-items-center gap-3 py-16 text-navy/70" role="status">
      <Mascot size={90} mood="think" />
      <p className="font-display text-lg">{label}</p>
    </div>
  )
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card mx-auto my-6 max-w-md p-6 text-center" role="alert">
      <p className="text-5xl">🛰️</p>
      <p className="mt-2 font-display text-xl">{message}</p>
      {onRetry && (
        <button className="btn btn-orange mt-4" onClick={onRetry}>
          Nochmal versuchen
        </button>
      )}
    </div>
  )
}

export function Modal({ open, children, onClose }: { open: boolean; children: ReactNode; onClose?: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/60 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="card max-h-[90vh] w-full max-w-lg overflow-auto p-6"
            initial={{ scale: 0.85, y: 30 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function BadgeToast({ badges, onDone }: { badges: { title: string; icon: string | null; description: string }[]; onDone: () => void }) {
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  useEffect(() => {
    if (!badges.length) return
    const id = window.setTimeout(() => doneRef.current(), 4200)
    return () => window.clearTimeout(id)
  }, [badges])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex flex-col items-center gap-2 px-3">
      <AnimatePresence>
        {badges.map((b) => (
          <motion.div
            key={b.title}
            initial={{ y: -40, opacity: 0, scale: 0.8 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex items-center gap-3 rounded-full bg-sun px-5 py-3 font-display text-navy shadow-pop"
          >
            <span className="text-3xl">{b.icon ?? '🏅'}</span>
            <span>
              <span className="block text-sm font-medium">Neues Abzeichen!</span>
              <span className="block text-lg font-semibold leading-tight">{b.title}</span>
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export const STATUS_LABEL: Record<string, { label: string; color: string; emoji: string }> = {
  draft: { label: 'Entwurf', color: '#E8DCC3', emoji: '✏️' },
  voting: { label: 'Abstimmung läuft', color: '#FFE08A', emoji: '🗳️' },
  rejected_by_class: { label: 'Klasse hat Nein gesagt', color: '#F7B6D2', emoji: '🙅' },
  open_for_support: { label: 'Sucht Unterstützung', color: '#B7C7F5', emoji: '📌' },
  submitted: { label: 'Eingereicht', color: '#8EDCD3', emoji: '📬' },
  in_review: { label: 'Wird geprüft', color: '#FFE08A', emoji: '🔎' },
  accepted: { label: 'Angenommen', color: '#B9E6A0', emoji: '🎉' },
  declined: { label: 'Abgelehnt – mit Begründung', color: '#FFB38A', emoji: '💬' },
}

export function StatusChip({ status }: { status: string }) {
  const s = STATUS_LABEL[status] ?? STATUS_LABEL.draft
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold text-navy" style={{ background: s.color }}>
      <span>{s.emoji}</span>
      {s.label}
    </span>
  )
}

export const EVENT_ICON: Record<string, string> = {
  created: '✏️',
  level_set: '🧭',
  poll_opened: '🗳️',
  poll_closed: '📊',
  wall: '📌',
  supported: '🤝',
  submitted: '📬',
  answered: '💬',
  mayor_chat: '🎙️',
}

export function Timeline({ events }: { events: { id: number; kind: string; note: string | null; created_at: string }[] }) {
  return (
    <ol className="relative ml-4 border-l-4 border-dashed border-navy/20 pl-6">
      {events.map((e) => (
        <li key={e.id} className="relative pb-4 last:pb-0">
          <span className="absolute -left-[2.35rem] grid h-9 w-9 place-items-center rounded-full border-4 border-cream bg-white text-lg shadow">
            {EVENT_ICON[e.kind] ?? '•'}
          </span>
          <p className="font-bold leading-snug">{e.note ?? e.kind}</p>
          <p className="text-sm text-navy/70">
            {new Date(e.created_at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
          </p>
        </li>
      ))}
    </ol>
  )
}
