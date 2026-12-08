import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { bigBurst } from '../lib/confetti'
import { sfx } from '../lib/sound'
import type { Proposal, ProposalLevel } from '../lib/types'
import { SpeakButton } from './ui'

export const LEVEL_CARDS: Record<ProposalLevel, { label: string; emoji: string; body: string; color: string }> = {
  schule: { label: 'Die Schule', emoji: '🏫', body: 'Schulleitung, Schulkonferenz', color: '#C7A6F5' },
  kommune: { label: 'Die Stadt', emoji: '🏘️', body: 'Rathaus, Stadtrat', color: '#FFB38A' },
  land: { label: 'Das Bundesland', emoji: '🏰', body: 'Landtag, Kultusministerium', color: '#8EDCD3' },
  bund: { label: 'Der Bund', emoji: '🏛️', body: 'Bundestag, Bundesregierung', color: '#FFC93C' },
}

/** Zählt beim Einblenden hoch. */
function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (to === 0) return
    let raf = 0
    const t0 = performance.now() + delay * 1000
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 900))
      setN(Math.round(to * p))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, delay])
  return <>{n}</>
}

/** Ergebnis der geheimen Abstimmung: erscheint erst nach dem Schließen, mit Animation. */
export function ResultCard({ proposal, big = false }: { proposal: Proposal; big?: boolean }) {
  const r = proposal.result
  const played = useRef(false)
  useEffect(() => {
    if (r && !played.current) {
      played.current = true
      if (r.passed) {
        sfx.levelUp()
        bigBurst()
      } else sfx.pop()
    }
  }, [r])
  if (!r) return null
  const total = Math.max(1, r.yes + r.no + r.abstain)
  const bars = [
    { key: 'yes', label: 'Ja', emoji: '👍', value: r.yes, color: '#1FB5A5' },
    { key: 'no', label: 'Nein', emoji: '👎', value: r.no, color: '#FF7F3F' },
    { key: 'abstain', label: 'Enthalten', emoji: '🤷', value: r.abstain, color: '#B7C7F5' },
  ]
  const barH = big ? 260 : 150
  return (
    <div className={`card ${big ? 'p-8' : 'p-5'}`}>
      <h3 className={big ? 'text-4xl' : 'text-2xl'}>📊 Das Ergebnis eurer geheimen Wahl</h3>
      <div className="mt-4 flex items-end justify-center gap-4 sm:gap-8" style={{ minHeight: barH + 70 }}>
        {bars.map((b, i) => (
          <div key={b.key} className="flex w-24 flex-col items-center sm:w-32">
            <p className={`font-display font-bold ${big ? 'text-5xl' : 'text-3xl'}`}>
              <CountUp to={b.value} delay={0.3 + i * 0.25} />
            </p>
            <motion.div
              className="mt-1 w-full rounded-t-2xl"
              style={{ background: b.color }}
              initial={{ height: 6 }}
              animate={{ height: Math.max(6, (b.value / total) * barH) }}
              transition={{ delay: 0.3 + i * 0.25, duration: 0.9, type: 'spring', stiffness: 70, damping: 14 }}
            />
            <p className="mt-2 text-center font-display text-lg">
              {b.emoji} {b.label}
            </p>
          </div>
        ))}
      </div>
      <motion.p
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.5 }}
        className={`mt-4 rounded-2xl p-4 text-center font-display ${big ? 'text-3xl' : 'text-xl'} ${r.passed ? 'bg-teal/25' : 'bg-orange/25'}`}
      >
        {r.passed ? '🎉 Mehrheit für Ja! Der Antrag hängt jetzt an der Antragswand.' : 'Keine Mehrheit. Das gehört zur Demokratie dazu – überlegt, was ihr ändern könnt.'}
      </motion.p>
    </div>
  )
}

/** Wahlgrundsätze: geheim, gleich, frei. */
export function VotingPrinciples() {
  const items = [
    { emoji: '🤫', title: 'Geheim', text: 'Niemand sieht, was du angekreuzt hast. So kann dich keiner unter Druck setzen.' },
    { emoji: '⚖️', title: 'Gleich', text: 'Jede Stimme zählt genau gleich viel – egal, wer sie abgibt.' },
    { emoji: '🕊️', title: 'Frei', text: 'Du entscheidest ganz allein. Niemand darf dich zu einer Antwort drängen.' },
  ]
  return (
    <div className="card p-5">
      <h3 className="text-2xl">🗳️ So funktioniert eine faire Wahl</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {items.map((it, i) => (
          <motion.div key={it.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8 + i * 0.2 }} className="rounded-2xl bg-cream-200 p-4">
            <p className="text-4xl">{it.emoji}</p>
            <p className="font-display text-xl">{it.title}</p>
            <p className="text-base">{it.text}</p>
          </motion.div>
        ))}
      </div>
      <div className="mt-3">
        <SpeakButton text="Wahlen sind geheim, gleich und frei. Geheim: niemand sieht, was du ankreuzt. Gleich: jede Stimme zählt gleich viel. Frei: du entscheidest allein." />
      </div>
    </div>
  )
}

/** Unterstützer-Stempel auf der Antragswand. */
export function SupportMeter({ count, quorum, big = false }: { count: number; quorum: number; big?: boolean }) {
  const slots = Array.from({ length: quorum }, (_, i) => i)
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {slots.map((i) => (
          <motion.span
            key={i}
            initial={false}
            animate={i < count ? { scale: [0.6, 1.2, 1], rotate: [-20, 6, 0] } : { scale: 1 }}
            className={`grid place-items-center rounded-full border-4 border-dashed font-display ${big ? 'h-16 w-16 text-3xl' : 'h-11 w-11 text-xl'} ${
              i < count ? 'border-teal-dark bg-teal text-navy' : 'border-navy/25 bg-white text-navy/40'
            }`}
          >
            {i < count ? '✓' : i + 1}
          </motion.span>
        ))}
      </div>
      <p className={`mt-1 font-bold ${big ? 'text-2xl' : 'text-base'}`}>
        {count} von {quorum} Klassen unterstützen den Antrag
      </p>
    </div>
  )
}

/** Antwort der Stelle mit Begründung. Auch "abgelehnt" ist ein Lernmoment. */
export function DecisionCard({ proposal }: { proposal: Proposal }) {
  const { status, decision_reason: reason } = proposal
  if (status !== 'accepted' && status !== 'declined' && status !== 'in_review') return null
  const ok = status === 'accepted'
  const text = status === 'in_review' ? 'Die Stelle prüft euren Antrag gerade.' : ok ? 'Euer Antrag wurde angenommen!' : 'Euer Antrag wurde nicht angenommen.'
  return (
    <div className={`card border-4 p-5 ${ok ? 'border-teal' : status === 'declined' ? 'border-orange' : 'border-sun'}`}>
      <h3 className="text-2xl">
        {ok ? '🎉' : status === 'declined' ? '💬' : '🔎'} {text}
      </h3>
      {reason && (
        <div className="mt-2 rounded-2xl bg-cream-200 p-4">
          <p className="text-sm font-bold uppercase tracking-wide text-navy/70">Begründung der Stelle</p>
          <p className="text-lg font-semibold leading-snug">{reason}</p>
          <div className="mt-2">
            <SpeakButton text={`${text} Begründung: ${reason}`} />
          </div>
        </div>
      )}
      {status === 'declined' && (
        <p className="mt-3 rounded-2xl bg-sun/40 p-3 font-semibold">
          🌱 Lernmoment: Auch ein Nein ist Demokratie. Ihr wisst jetzt, warum – und könnt euren Antrag verbessern oder die richtige Stelle ansprechen.
        </p>
      )}
    </div>
  )
}
