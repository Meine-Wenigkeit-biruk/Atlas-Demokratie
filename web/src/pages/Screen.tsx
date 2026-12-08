import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Mascot } from '../components/art'
import { DecisionCard, LEVEL_CARDS, ResultCard, SupportMeter } from '../components/proposal'
import { StatusChip } from '../components/ui'
import { burst } from '../lib/confetti'
import { useSnapshotStream } from '../lib/hooks'
import type { LeaderEntry, Proposal, RecentAnswer } from '../lib/types'

const LEVEL_NAMES = ['', 'Europa', 'Deutschland', 'Hessen', 'Meine Stadt', 'Meine Schule']

function Leaderboard({ teams }: { teams: LeaderEntry[] }) {
  const max = Math.max(100, ...teams.map((t) => t.xp))
  if (teams.length === 0) {
    return (
      <div className="grid h-full place-items-center text-center">
        <div>
          <Mascot size={200} mood="cheer" className="mx-auto" />
          <p className="mt-4 font-display text-4xl">Wer macht mit?</p>
          <p className="text-2xl font-semibold text-cream/80">Gebt den Klassencode auf dem Tablet ein.</p>
        </div>
      </div>
    )
  }
  return (
    <ul className="space-y-4">
      <AnimatePresence initial={false}>
        {teams.map((t, i) => (
          <motion.li key={t.id} layout initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 20 }} className="flex items-center gap-5">
            <span className="w-10 text-right font-display text-4xl font-bold text-sun">{i + 1}</span>
            <motion.span
              key={t.xp}
              initial={{ scale: 1.25, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              className="grid h-24 w-24 shrink-0 place-items-center rounded-full border-4 border-cream/80 text-6xl shadow-pop"
              style={{ background: t.color }}
            >
              {t.avatar}
            </motion.span>
            <div className="flex-1">
              <div className="flex items-baseline justify-between">
                <p className="font-display text-3xl">{t.nickname}</p>
                <motion.p key={t.xp} initial={{ scale: 1.4, color: '#FFC93C' }} animate={{ scale: 1, color: '#FBF6EC' }} className="font-display text-4xl font-bold">
                  {t.xp} <span className="text-xl">XP</span>
                </motion.p>
              </div>
              <div className="mt-1 h-7 overflow-hidden rounded-full bg-white/15">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: `linear-gradient(90deg, ${t.color}, #FFC93C)` }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(3, (t.xp / max) * 100)}%` }}
                  transition={{ type: 'spring', stiffness: 70, damping: 16 }}
                />
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

function Pop({ a, onDone }: { a: RecentAnswer; onDone: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, 3200)
    return () => window.clearTimeout(id)
  }, [onDone])
  return (
    <motion.div
      initial={{ y: 80, opacity: 0, scale: 0.8 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -30, opacity: 0 }}
      className={`flex items-center gap-4 rounded-full px-7 py-4 font-display text-3xl shadow-pop ${a.correct ? 'bg-teal text-navy' : 'bg-sun text-navy'}`}
    >
      <span className="text-5xl">{a.avatar}</span>
      <span>
        {a.nickname}: {a.correct ? 'richtig! ✨' : 'knifflig! 🤔'}
      </span>
    </motion.div>
  )
}

function Level5Panel({ p }: { p: Proposal }) {
  const lvl = p.responsible_level ? LEVEL_CARDS[p.responsible_level] : null
  return (
    <section className="rounded-[2rem] bg-cream p-6 text-navy shadow-card">
      <p className="font-display text-lg font-medium text-orange-dark">Level 5 · Klasse {p.classroom_name}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h2 className="text-4xl leading-tight">
          {p.competence_icon ?? '📝'} {p.title}
        </h2>
        <StatusChip status={p.status} />
      </div>
      <p className="mt-1 text-xl font-semibold">{p.wish}</p>
      {lvl && (
        <p className="mt-1 text-lg font-bold text-navy/70">
          Zuständig: {lvl.emoji} {lvl.label}
        </p>
      )}

      {p.status === 'voting' && p.poll && (
        <div className="mt-5 text-center">
          <p className="font-display text-2xl">🗳️ Geheime Abstimmung läuft</p>
          <p className="font-display text-8xl font-bold">
            {p.poll.votes_cast}
            <span className="text-5xl text-navy/60"> / {p.poll.eligible}</span>
          </p>
          <div className="mx-auto mt-2 flex max-w-md flex-wrap justify-center gap-2">
            {Array.from({ length: Math.max(p.poll.eligible, 1) }, (_, i) => (
              <motion.span key={i} animate={i < p.poll!.votes_cast ? { scale: [0.5, 1.2, 1] } : {}} className={`grid h-12 w-12 place-items-center rounded-full text-2xl ${i < p.poll!.votes_cast ? 'bg-teal' : 'bg-cream-300'}`}>
                {i < p.poll!.votes_cast ? '🗳️' : ''}
              </motion.span>
            ))}
          </div>
          <p className="mt-2 text-lg font-bold text-navy/70">Das Ergebnis erscheint erst, wenn die Lehrkraft die Wahl schließt.</p>
        </div>
      )}

      {p.result && (
        <div className="mt-4">
          <ResultCard proposal={p} big />
        </div>
      )}

      {['open_for_support', 'submitted', 'in_review', 'accepted', 'declined'].includes(p.status) && (
        <div className="mt-5">
          <SupportMeter count={p.support_count} quorum={p.quorum} big />
          {(p.status === 'submitted' || p.status === 'in_review') && <p className="mt-2 text-3xl font-bold">📬 Quorum erreicht – eingereicht!</p>}
        </div>
      )}
      <div className="mt-4">
        <DecisionCard proposal={p} />
      </div>
    </section>
  )
}

/** Beamer-Ansicht: große Schrift, Teams als Figuren mit Balken, Live-Animation bei Punkten. */
export default function Screen() {
  const { code = '' } = useParams()
  const { snapshot, connected, missing } = useSnapshotStream(code.toUpperCase())
  const [pops, setPops] = useState<RecentAnswer[]>([])
  const seen = useRef<number | null>(null)

  useEffect(() => {
    if (!snapshot) return
    const latest = snapshot.recent[0]?.id ?? 0
    if (seen.current === null) {
      seen.current = latest // beim Start keine alten Ereignisse abspielen
      return
    }
    const fresh = snapshot.recent.filter((a) => a.id > (seen.current ?? 0)).reverse()
    if (fresh.length) {
      seen.current = latest
      setPops((p) => [...p, ...fresh].slice(-3))
      if (fresh.some((a) => a.correct)) burst(0.5, 0.85)
    }
  }, [snapshot])

  if (missing) {
    return (
      <div className="grid min-h-screen place-items-center bg-navy p-8 text-center text-cream">
        <div>
          <p className="text-8xl">🔍</p>
          <p className="mt-4 font-display text-5xl">Diesen Klassencode gibt es nicht: {code}</p>
        </div>
      </div>
    )
  }
  if (!snapshot) {
    return (
      <div className="grid min-h-screen place-items-center bg-navy text-cream">
        <div className="text-center">
          <Mascot size={160} mood="think" className="mx-auto" />
          <p className="mt-4 font-display text-4xl">Verbinde mit dem Schul-Server …</p>
        </div>
      </div>
    )
  }

  const { classroom, teams, recent, proposals } = snapshot
  const focus = proposals.find((p) => p.status !== 'draft')
  return (
    <div className="min-h-screen bg-navy px-8 py-6 text-cream" style={{ backgroundImage: 'radial-gradient(#2a3c63 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }}>
      <header className="flex flex-wrap items-center gap-6">
        <Mascot size={84} />
        <div>
          <h1 className="font-display text-5xl font-bold leading-none">
            Demokratie-<span className="text-sun">Atlas</span>
          </h1>
          <p className="mt-1 text-2xl font-semibold text-cream/80">
            {classroom.school} · Klasse {classroom.name}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-6">
          <div className="rounded-3xl bg-cream px-7 py-3 text-center text-navy">
            <p className="font-display text-base font-medium">Klassencode</p>
            <p className="font-display text-6xl font-bold tracking-[0.2em]">{classroom.join_code}</p>
          </div>
          <span className={`flex items-center gap-2 text-lg font-bold ${connected ? 'text-teal' : 'text-orange'}`}>
            <span className={`h-4 w-4 rounded-full ${connected ? 'animate-pulse bg-teal' : 'bg-orange'}`} />
            {connected ? 'Live' : 'Verbindung weg …'}
          </span>
        </div>
      </header>

      <div className={`mt-8 grid gap-8 ${focus ? 'xl:grid-cols-[1fr_1fr]' : ''}`}>
        <section>
          <h2 className="mb-4 font-display text-3xl text-sun">🏆 Punkte</h2>
          <Leaderboard teams={teams} />
          {recent.length > 0 && (
            <div className="mt-8">
              <h3 className="mb-2 font-display text-2xl text-cream/80">Gerade eben</h3>
              <ul className="space-y-1 text-xl font-semibold text-cream/90">
                {recent.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    {a.avatar} {a.nickname} · Level {a.level} ({LEVEL_NAMES[a.level]}) {a.correct ? '✅' : '💭'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        {focus && <Level5Panel key={focus.id} p={focus} />}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-8 z-50 flex flex-col items-center gap-3">
        <AnimatePresence>
          {pops.map((a) => (
            <Pop key={a.id} a={a} onDone={() => setPops((p) => p.filter((x) => x.id !== a.id))} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
