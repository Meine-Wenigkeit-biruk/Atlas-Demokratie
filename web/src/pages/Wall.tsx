import { motion } from 'framer-motion'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Scene } from '../components/art'
import { DecisionCard, LEVEL_CARDS, SupportMeter } from '../components/proposal'
import { Page, SoundToggle, StatusChip, Timeline, TopBar } from '../components/ui'
import { api } from '../lib/api'
import { bigBurst } from '../lib/confetti'
import { usePoll } from '../lib/hooks'
import { useSession } from '../lib/session'
import { sfx } from '../lib/sound'
import type { Proposal } from '../lib/types'

function WallCard({ p, token, onChange }: { p: Proposal; token: string | null; onChange: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [events, setEvents] = useState<Proposal['events'] | null>(null)
  const level = p.responsible_level ? LEVEL_CARDS[p.responsible_level] : null
  const canSupport = !!token && p.status === 'open_for_support' && !p.is_own_class && !p.supported_by_my_class

  async function support() {
    setBusy(true)
    setError(null)
    try {
      const res = await api<Proposal>(`/proposals/${p.id}/support`, { token, method: 'POST', body: {} })
      sfx.correct()
      if (res.status === 'submitted') {
        sfx.levelUp()
        bigBurst()
      }
      onChange()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function toggleTimeline() {
    if (events) return setEvents(null)
    const full = await api<Proposal>(`/proposals/${p.id}`, { token })
    setEvents(full.events ?? [])
  }

  return (
    <motion.article layout initial={{ opacity: 0, y: 24, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} className="card relative p-5">
      <span className="absolute -top-3 left-6 h-6 w-6 rounded-full bg-orange shadow-pop" aria-hidden />
      <div className="flex items-start gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-cream-200 text-3xl">{p.competence_icon ?? '📝'}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl leading-tight">{p.title}</h3>
          <p className="text-sm font-bold text-navy/70">
            Klasse {p.classroom_name}
            {level ? ` · zuständig: ${level.emoji} ${level.label}` : ''}
          </p>
        </div>
      </div>
      <div className="mt-2">
        <StatusChip status={p.status} />
      </div>
      <p className="mt-3 text-base">
        <b>Problem:</b> {p.problem}
      </p>
      <p className="text-base">
        <b>Wunsch:</b> {p.wish}
      </p>
      {p.result && (
        <p className="mt-2 text-sm font-bold text-navy/80">
          🗳️ Abstimmung der Klasse: {p.result.yes} Ja · {p.result.no} Nein · {p.result.abstain} Enthalten
        </p>
      )}
      <div className="mt-3">
        <SupportMeter count={p.support_count} quorum={p.quorum} />
      </div>
      <DecisionCard proposal={p} />
      {error && (
        <p role="alert" className="mt-2 rounded-2xl bg-orange/20 p-2 font-bold">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {canSupport && (
          <button className="btn btn-teal" disabled={busy} onClick={() => void support()}>
            🤝 Unterstützen
          </button>
        )}
        {p.is_own_class && <span className="chip !bg-sun">Das ist euer Antrag</span>}
        {p.supported_by_my_class && <span className="chip !bg-teal/40">✓ Eure Klasse unterstützt ihn</span>}
        {!token && p.status === 'open_for_support' && <span className="chip">Zum Unterstützen: mit der Klasse anmelden</span>}
        <button className="btn btn-ghost btn-sm" onClick={() => void toggleTimeline()}>
          🕒 Zeitleiste {events ? 'verbergen' : 'zeigen'}
        </button>
      </div>
      {events && (
        <div className="mt-4 rounded-2xl bg-cream-200 p-4">
          <Timeline events={events} />
        </div>
      )}
    </motion.article>
  )
}

/** Antragswand: Anträge aller Klassen, Unterstützung (eine Stimme pro Klasse), Quorum. */
export default function Wall() {
  const { session } = useSession()
  const token = session?.token ?? null
  const wall = usePoll(() => api<Proposal[]>('/wall', { token }), 3000)
  const items = wall.data ?? []
  return (
    <>
      {session ? (
        <TopBar back="/play" />
      ) : (
        <header className="bg-navy text-cream">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
            <Link to="/" className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-2xl" aria-label="Startseite">
              ←
            </Link>
            <span className="font-display text-xl">Demokratie-Atlas</span>
            <span className="ml-auto">
              <SoundToggle />
            </span>
          </div>
        </header>
      )}
      <Scene kind="stadt" height={150} className="border-b-4 border-navy/10">
        <div className="relative mx-auto flex h-full max-w-5xl items-end px-4 pb-3">
          <div className="rounded-2xl bg-white/85 px-4 py-2 shadow-card backdrop-blur">
            <h1 className="font-display text-3xl leading-none">📌 Die Antragswand</h1>
            <p className="font-semibold">Anträge von Klassen – unterstützt, was ihr gut findet!</p>
          </div>
        </div>
      </Scene>
      <Page wide>
        <p className="mb-5 max-w-3xl text-lg">
          Jede Klasse hat pro Antrag <b>eine</b> Stimme. Wenn genug Klassen unterstützen (das Quorum), wird der Antrag <b>eingereicht</b> und die zuständige Stelle antwortet.
        </p>
        {wall.error && <p className="card p-4 font-bold">{wall.error}</p>}
        {wall.data && items.length === 0 && (
          <div className="card p-8 text-center">
            <p className="text-6xl">📭</p>
            <p className="mt-2 font-display text-2xl">Noch hängt hier nichts.</p>
            <p>Sobald eine Klasse in Level 5 mit Mehrheit abgestimmt hat, erscheint ihr Antrag hier.</p>
          </div>
        )}
        <div className="grid items-start gap-6 md:grid-cols-2">
          {items.map((p) => (
            <WallCard key={p.id} p={p} token={token} onChange={() => void wall.reload()} />
          ))}
        </div>
      </Page>
    </>
  )
}
