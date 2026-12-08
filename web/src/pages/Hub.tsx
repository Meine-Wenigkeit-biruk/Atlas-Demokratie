import { motion } from 'framer-motion'
import { Fragment, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Mascot, Scene } from '../components/art'
import { Page, Spinner, SpeakButton, TopBar } from '../components/ui'
import { useSession } from '../lib/session'
import type { LevelProgress } from '../lib/types'

const KINDS = ['europa', 'deutschland', 'hessen', 'stadt', 'schule'] as const

function Connector({ flip }: { flip: boolean }) {
  return (
    <svg viewBox="0 0 400 70" className="mx-auto -my-2 hidden h-16 w-full max-w-md md:block" aria-hidden>
      <path
        d={flip ? 'M330 0 C330 40 70 30 70 70' : 'M70 0 C70 40 330 30 330 70'}
        fill="none"
        stroke="#1B2A49"
        strokeOpacity="0.35"
        strokeWidth="6"
        strokeDasharray="4 14"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Station({ lvl, index, kind }: { lvl: LevelProgress; index: number; kind: (typeof KINDS)[number] }) {
  const pct = lvl.answered ? Math.round((lvl.correct / lvl.answered) * 100) : 0
  const to = lvl.level === 5 ? '/level5' : `/play/${lvl.level}`
  const locked = !lvl.unlocked
  const inner = (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
      whileHover={locked ? undefined : { y: -4 }}
      className={`card relative overflow-hidden ${locked ? 'grayscale' : ''}`}
    >
      <Scene kind={kind} height={150} />
      <div className="absolute left-3 top-3 grid h-12 w-12 place-items-center rounded-full bg-navy font-display text-2xl font-bold text-sun shadow-pop">
        {lvl.passed ? '✓' : lvl.level}
      </div>
      {locked && (
        <div className="absolute inset-x-0 top-0 grid h-[150px] place-items-center bg-navy/45 text-6xl">🔒</div>
      )}
      <div className="p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-2xl">{lvl.title}</h3>
          {lvl.passed && <span className="chip !bg-sun">Geschafft!</span>}
        </div>
        <p className="font-semibold text-navy/80">{lvl.subtitle}</p>
        {lvl.level < 5 ? (
          <div className="mt-3">
            <div className="relative h-4 overflow-hidden rounded-full bg-cream-200">
              <motion.div
                className="h-full rounded-full bg-teal"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8 }}
              />
              <div className="absolute inset-y-0 left-[70%] w-1 bg-navy/50" title="70 % schaltet das nächste Level frei" />
            </div>
            <p className="mt-1 text-sm font-bold">
              {lvl.answered ? `${lvl.correct} von ${lvl.answered} richtig` : 'Noch nicht gespielt'} · 70 % öffnen das nächste Level
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm font-bold">{locked ? 'Die Lehrkraft schaltet dieses Level frei.' : 'Alle zusammen: Antrag, Abstimmung, Antragswand'}</p>
        )}
        {!locked && <span className="btn btn-orange mt-4 w-full">{lvl.answered || lvl.level === 5 ? 'Weiterspielen' : 'Los geht’s'} →</span>}
        {locked && <span className="btn btn-ghost mt-4 w-full !cursor-not-allowed opacity-70">{lvl.level === 5 ? 'Wartet auf die Lehrkraft' : 'Noch gesperrt'}</span>}
      </div>
    </motion.div>
  )
  return locked ? <div aria-disabled>{inner}</div> : <Link to={to}>{inner}</Link>
}

export default function Hub() {
  const { me, reload } = useSession()
  useEffect(() => {
    void reload()
    const id = window.setInterval(() => void reload(), 5000) // Freigaben der Lehrkraft erscheinen automatisch
    return () => window.clearInterval(id)
  }, [reload])
  if (!me) return <Spinner />
  const { team, progress } = me
  const greeting = `Hallo, ${team.nickname}! Wohin soll die Reise gehen? Löst Aufgaben, sammelt Punkte und schaltet die nächste Station frei.`
  return (
    <>
      <TopBar />
      <Page>
        <div className="mb-8 flex items-end gap-3">
          <Mascot size={110} mood="cheer" className="shrink-0" />
          <div className="card relative flex-1 p-4">
            <p className="font-display text-2xl">
              Hallo, <span style={{ color: '#D9602A' }}>{team.nickname}</span> {team.avatar}
            </p>
            <p className="text-lg font-semibold">Wohin soll die Reise gehen?</p>
            <div className="mt-2">
              <SpeakButton text={greeting} />
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-3xl gap-5">
          {progress.levels.map((lvl, i) => (
            <Fragment key={lvl.level}>
              <div className={i % 2 === 0 ? 'md:mr-auto md:w-[78%]' : 'md:ml-auto md:w-[78%]'}>
                <Station lvl={lvl} index={i} kind={KINDS[i]} />
              </div>
              {i < 4 && <Connector flip={i % 2 === 1} />}
            </Fragment>
          ))}
        </div>

        <section className="mx-auto mt-10 max-w-3xl">
          <h2 className="mb-3 text-2xl">🏅 Deine Abzeichen</h2>
          <div className="flex flex-wrap gap-3">
            {progress.badges.length === 0 && <p className="card p-4 font-semibold">Beantwortet Fragen, dann bekommt ihr hier Abzeichen!</p>}
            {progress.badges.map((b) => (
              <motion.div key={b.code} initial={{ scale: 0 }} animate={{ scale: 1 }} className="card flex items-center gap-3 p-3 pr-5" title={b.description}>
                <span className="grid h-12 w-12 place-items-center rounded-full bg-sun text-2xl">{b.icon ?? '🏅'}</span>
                <span>
                  <span className="block font-display text-lg leading-tight">{b.title}</span>
                  <span className="block text-sm">{b.description}</span>
                </span>
              </motion.div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/wall" className="btn btn-navy">
              📌 Antragswand ansehen
            </Link>
            <Link to="/pass" className="btn btn-ghost">
              🛂 Mein Demokratie-Pass
            </Link>
            <Link to="/" className="btn btn-ghost" onClick={() => undefined}>
              🏠 Startseite
            </Link>
          </div>
        </section>
      </Page>
    </>
  )
}
