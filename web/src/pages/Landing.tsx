import { motion } from 'framer-motion'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EuStars, Mascot, Scene } from '../components/art'
import { Modal, SoundToggle } from '../components/ui'
import { useSession } from '../lib/session'

const STATIONS = [
  { kind: 'europa', title: 'Europa', text: 'Wer sind unsere Nachbarn?' },
  { kind: 'deutschland', title: 'Deutschland', text: '16 Bundesländer entdecken' },
  { kind: 'hessen', title: 'Hessen', text: 'Kreise und Städte' },
  { kind: 'stadt', title: 'Meine Stadt', text: 'Wer entscheidet was?' },
  { kind: 'schule', title: 'Meine Schule', text: 'Euer eigener Antrag!' },
] as const

export default function Landing() {
  const { session, me } = useSession()
  const nav = useNavigate()
  const [beamer, setBeamer] = useState(false)
  const [code, setCode] = useState('')

  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden bg-navy text-cream">
        <div className="absolute right-3 top-3 z-10">
          <SoundToggle />
        </div>
        <div className="absolute inset-0 opacity-30">
          <Scene kind="europa" height="100%" />
        </div>
        <div className="relative mx-auto grid max-w-5xl items-center gap-6 px-5 pb-16 pt-12 md:grid-cols-[1fr_auto]">
          <div>
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mb-4 flex items-center gap-3">
              <EuStars size={46} />
              <span className="chip !bg-sun">Für Kinder von 7 bis 14</span>
            </motion.div>
            <motion.h1
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="font-display text-5xl font-bold leading-tight sm:text-7xl"
            >
              Demokratie-<span className="text-sun">Atlas</span>
            </motion.h1>
            <motion.p initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="mt-4 max-w-xl text-xl font-semibold leading-snug text-cream">
              Reist von Europa bis zu eurer Schule, lernt wer wo entscheidet – und schreibt am Ende einen echten Antrag!
            </motion.p>
            <div className="mt-8 flex flex-wrap gap-3">
              {session && me ? (
                <Link to="/play" className="btn btn-sun">
                  <span className="text-2xl">{me.team.avatar}</span> Weiterspielen als {me.team.nickname}
                </Link>
              ) : (
                <Link to="/join" className="btn btn-orange text-xl">
                  🚀 Ich spiele mit
                </Link>
              )}
              <Link to="/teacher" className="btn btn-teal">
                🧑‍🏫 Lehrkraft
              </Link>
              <button className="btn btn-ghost" onClick={() => setBeamer(true)}>
                📽️ Beamer
              </button>
              <Link to="/wall" className="btn btn-ghost">
                📌 Antragswand
              </Link>
            </div>
          </div>
          <div className="hidden justify-self-center md:block">
            <Mascot size={230} mood="cheer" />
          </div>
        </div>
        <svg viewBox="0 0 800 40" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-10 w-full" aria-hidden>
          <path d="M0 40 V18 Q100 0 200 16 T400 14 T600 18 T800 12 V40Z" fill="#FBF6EC" />
        </svg>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10">
        <h2 className="mb-1 text-center text-3xl">Eure Reise in fünf Stationen</h2>
        <p className="mb-6 text-center text-lg">Von ganz weit weg bis ganz nah – und zum Schluss entscheidet ihr mit!</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {STATIONS.map((s, i) => (
            <motion.div
              key={s.kind}
              initial={{ y: 30, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.07 }}
              className="card overflow-hidden"
            >
              <Scene kind={s.kind} height={110} />
              <div className="p-3">
                <p className="font-display text-sm font-medium text-orange-dark">Station {i + 1}</p>
                <p className="font-display text-xl">{s.title}</p>
                <p className="text-sm font-semibold text-navy/80">{s.text}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            ['🔒', 'Keine Namen, kein Konto', 'Ihr bekommt ein Tier und eine Farbe, zum Beispiel „Roter Fuchs“.'],
            ['🏫', 'Alles bleibt in der Schule', 'Alle Daten liegen auf dem Schul-Server. Es geht nichts ins Internet.'],
            ['🗳️', 'Geheim abstimmen', 'Niemand sieht, wie ihr abgestimmt habt – wie bei einer echten Wahl.'],
          ].map(([icon, title, text]) => (
            <div key={title} className="card flex gap-4 p-5">
              <span className="text-4xl">{icon}</span>
              <div>
                <h3 className="text-xl">{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal open={beamer} onClose={() => setBeamer(false)}>
        <h2 className="text-2xl">📽️ Beamer-Ansicht öffnen</h2>
        <p className="mt-1">Gebt den Klassencode ein. Der Beamer zeigt dann live die Punkte.</p>
        <form
          className="mt-4 flex gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim().length === 6) nav(`/screen/${code.trim().toUpperCase()}`)
          }}
        >
          <input
            className="field text-center font-display text-3xl uppercase tracking-[0.3em]"
            value={code}
            maxLength={6}
            autoFocus
            autoCapitalize="characters"
            aria-label="Klassencode"
            placeholder="ABC123"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button className="btn btn-orange" disabled={code.trim().length !== 6}>
            Los
          </button>
        </form>
        <p className="mt-3 text-sm text-navy/70">Zum Ausprobieren: DEMO4B</p>
      </Modal>
    </div>
  )
}
