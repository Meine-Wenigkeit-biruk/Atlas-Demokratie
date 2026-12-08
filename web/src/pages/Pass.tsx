import { motion } from 'framer-motion'
import { Mascot } from '../components/art'
import { Page, Spinner, TopBar } from '../components/ui'
import { useSession } from '../lib/session'

const STAMPS = [
  { level: 1, name: 'Europa', emoji: '🌍' },
  { level: 2, name: 'Deutschland', emoji: '🗺️' },
  { level: 3, name: 'Hessen', emoji: '🏰' },
  { level: 4, name: 'Meine Stadt', emoji: '🏙️' },
  { level: 5, name: 'Meine Schule', emoji: '🏫' },
]

/** Demokratie-Pass mit Stempeln und Urkunde - druckbar (Strg+P). */
export default function Pass() {
  const { me } = useSession()
  if (!me) return <Spinner />
  const { team, progress, classroom } = me
  const proposer = progress.badges.some((b) => b.code === 'proposer')
  const done = (lvl: number) => (lvl === 5 ? proposer : (progress.levels.find((l) => l.level === lvl)?.passed ?? false))
  const stamps = STAMPS.filter((s) => done(s.level)).length
  return (
    <>
      <div className="no-print">
        <TopBar back="/play" />
      </div>
      <Page>
        <div className="no-print mb-4 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">🛂 Mein Demokratie-Pass</h1>
          <button className="btn btn-orange ml-auto" onClick={() => window.print()}>
            🖨️ Pass &amp; Urkunde drucken
          </button>
        </div>

        <section className="print-page card p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-5">
            <span className="grid h-28 w-28 place-items-center rounded-full text-7xl shadow-pop" style={{ background: team.color }}>
              {team.avatar}
            </span>
            <div>
              <p className="font-display text-sm uppercase tracking-widest text-orange-dark">Demokratie-Pass</p>
              <h2 className="text-5xl leading-tight">{team.nickname}</h2>
              <p className="text-lg font-semibold">
                {classroom.school} · Klasse {classroom.name} · {progress.xp} XP · Stufe {progress.rank}
              </p>
            </div>
            <Mascot size={100} mood="cheer" className="ml-auto" />
          </div>

          <h3 className="mb-3 mt-8 text-2xl">Stempel</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {STAMPS.map((s, i) => {
              const got = done(s.level)
              return (
                <motion.div
                  key={s.level}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, rotate: got ? (i % 2 ? 5 : -5) : 0 }}
                  transition={{ delay: i * 0.1, type: 'spring' }}
                  className={`grid aspect-square place-items-center rounded-full border-[6px] border-dashed p-2 text-center ${got ? 'border-teal-dark bg-teal/25' : 'border-navy/25 bg-cream-200 grayscale'}`}
                >
                  <div>
                    <p className="text-4xl">{s.emoji}</p>
                    <p className="font-display text-base leading-tight">{s.name}</p>
                    <p className="text-sm font-bold">{got ? '✓ geschafft' : 'offen'}</p>
                  </div>
                </motion.div>
              )
            })}
          </div>

          <h3 className="mb-3 mt-8 text-2xl">Abzeichen</h3>
          <div className="flex flex-wrap gap-3">
            {progress.badges.length === 0 && <p className="font-semibold">Noch keine Abzeichen – spielt weiter!</p>}
            {progress.badges.map((b) => (
              <span key={b.code} className="chip !bg-sun !text-base">
                {b.icon} {b.title}
              </span>
            ))}
          </div>

          {stamps === 5 && (
            <div className="mt-8 rounded-3xl border-4 border-double border-navy p-6 text-center">
              <p className="font-display text-sm uppercase tracking-widest text-orange-dark">Urkunde</p>
              <p className="mt-2 font-display text-3xl">
                {team.avatar} {team.nickname}
              </p>
              <p className="mx-auto mt-2 max-w-xl text-lg font-semibold">
                hat die Reise durch den Demokratie-Atlas gemacht – von Europa bis zur eigenen Schule – und weiß jetzt, wer wo entscheidet und wie man mitbestimmen kann.
              </p>
              <p className="mt-3 text-sm font-bold">{new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
            </div>
          )}
          {stamps < 5 && <p className="no-print mt-6 rounded-2xl bg-sun/40 p-3 font-bold">Mit allen 5 Stempeln gibt es eine Urkunde zum Ausdrucken.</p>}
        </section>
      </Page>
    </>
  )
}
