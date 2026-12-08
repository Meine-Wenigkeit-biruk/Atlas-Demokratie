import { motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EuStars, Mascot } from '../components/art'
import { ErrorNote, Modal, Page, Spinner } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { teacherStore, useSession } from '../lib/session'
import type { Team } from '../lib/types'

interface DemoInfo {
  enabled: boolean
  teacher: { code: string; pin: string }
  teams: { token: string; team: Team; code: string }[]
}

const STEPS: { title: string; text: string; to?: string; label?: string }[] = [
  { title: 'Lehrkraft einrichten', text: 'Als Lehrkraft einsteigen, „Alle Level freischalten“ und „Level 5 freigeben“ einschalten.', to: '/teacher', label: 'Zur Lehrkraft-Seite' },
  { title: 'Beamer zeigen', text: 'Die Live-Ansicht für den Projektor: Punkte erscheinen sofort, wenn die Kinder antworten.', to: '/screen/DEMO4B', label: 'Beamer öffnen' },
  { title: 'Level 2 spielen', text: 'Als Roter Fuchs spielen: Kachelkarte, Punkte, Zeitbonus, gelöste Länder leuchten.', to: '/play/2', label: 'Level 2 starten' },
  { title: 'Level 4: Wer entscheidet?', text: 'Karten mit kindgerechter Erklärung und Vorlesen.', to: '/play/4', label: 'Level 4 starten' },
  { title: 'Level 5: Antrag und Abstimmung', text: 'Idee wählen, mit der Bürgermeisterin sprechen, geheime Abstimmung: Rotes Team abstimmen, dann im zweiten Fenster als Blaue Eule.', to: '/level5', label: 'Level 5 öffnen' },
  { title: 'Antragswand und Quorum', text: 'Den Zebrastreifen-Antrag (2/3) unterstützen: Er springt auf „eingereicht“. Lehrkraft antwortet mit Begründung.', to: '/wall', label: 'Antragswand' },
  { title: 'Beweis: alles in Postgres', text: 'Alle Tabellen live aus der Datenbank. Im Netzwerk-Tab gehen alle Anfragen nur an die eigene Herkunft.', to: '/admin/db', label: 'Datenbank-Ansicht' },
]

/** Vorführungsseite: kurze Einführung, feste Demo-Zugänge (Lehrkraft + zwei Teams) und der Ablauf. */
export default function Demo() {
  const nav = useNavigate()
  const { login, logout, session } = useSession()
  const [info, setInfo] = useState<DemoInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [express, setExpress] = useState(false)

  const load = useCallback(() => {
    api<DemoInfo>('/demo')
      .then((d) => {
        setInfo(d)
        setError(null)
      })
      .catch((e: Error) => setError(e instanceof ApiError && e.status === 404 ? 'Der Demo-Modus ist ausgeschaltet (SEED_DEMO=0).' : e.message))
  }, [])
  useEffect(load, [load])

  async function reset() {
    setBusy(true)
    try {
      setInfo(await api<DemoInfo>('/demo/reset', { method: 'POST', body: {} }))
      teacherStore.clear()
      logout()
      setConfirm(false)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  /** Schnellstart für die Vorführung: alle Level und Level 5 sofort freischalten. */
  async function unlockAll() {
    if (!info) return
    setBusy(true)
    try {
      await api(`/classrooms/${info.teacher.code}/settings`, { pin: info.teacher.pin, body: { unlock_all: true, level5_open: true } })
      setExpress(true)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function asTeacher() {
    if (!info) return
    teacherStore.set({ code: info.teacher.code, pin: info.teacher.pin })
    nav('/teacher')
  }

  function asTeam(t: DemoInfo['teams'][number]) {
    login({ token: t.token, team: t.team, code: t.code })
    nav('/play')
  }

  if (error && !info) return <ErrorNote message={error} onRetry={load} />
  if (!info) return <Spinner />

  return (
    <div className="min-h-screen">
      <section className="bg-navy px-5 pb-10 pt-8 text-cream">
        <div className="mx-auto grid max-w-5xl items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <EuStars size={40} />
              <span className="chip !bg-sun">Vorführung</span>
            </div>
            <h1 className="font-display text-4xl font-bold sm:text-5xl">
              Willkommen im Demokratie-<span className="text-sun">Atlas</span>
            </h1>
            <p className="mt-3 max-w-2xl text-lg font-semibold leading-snug">
              Kinder von 7 bis 14 reisen von Europa bis zur eigenen Schule, lernen, wer wo entscheidet, und schreiben am Ende
              einen echten Antrag – mit geheimer Abstimmung, Antragswand und Antwort der zuständigen Stelle.
            </p>
            <ul className="mt-4 grid gap-1 text-base sm:grid-cols-3">
              <li>🔒 Keine Namen, keine Konten</li>
              <li>🏫 Alles läuft lokal in der Schule</li>
              <li>🗳️ Wirklich geheime Abstimmung</li>
            </ul>
          </div>
          <div className="hidden md:block">
            <Mascot size={170} mood="cheer" />
          </div>
        </div>
      </section>

      <Page wide>
        <h2 className="mb-1 text-3xl">Live-Zugänge zum Ausprobieren</h2>
        <p className="mb-5 text-lg">
          Echte Konten gibt es bewusst nicht. Für die Vorführung sind eine Lehrkraft und zwei Schüler-Teams fest angelegt.
        </p>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <button className="btn btn-sun" disabled={busy || express} onClick={() => void unlockAll()}>
            {express ? '✅ Alle Level und Level 5 sind frei' : '⚡ Schnellstart: alle Level und Level 5 freischalten'}
          </button>
          <span className="text-sm text-navy/70">Spart in der Vorführung den Weg über die Lehrkraft-Seite.</span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card flex flex-col p-5">
            <p className="text-4xl">🧑‍🏫</p>
            <h3 className="text-xl">Lehrkraft (Admin)</h3>
            <p className="text-sm text-navy/80">
              Klassencode <b className="font-display">{info.teacher.code}</b> · PIN <b className="font-display">{info.teacher.pin}</b>
            </p>
            <p className="mt-1 flex-1 text-sm">Schaltet Level frei, öffnet und schließt Abstimmungen, beantwortet Anträge.</p>
            <button className="btn btn-teal mt-3" onClick={asTeacher}>
              Als Lehrkraft einsteigen
            </button>
          </motion.div>

          {info.teams.map((t, i) => (
            <motion.div key={t.token} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.08 * (i + 1) }} className="card flex flex-col p-5">
              <span className="grid h-14 w-14 place-items-center rounded-full text-3xl" style={{ background: t.team.color }}>
                {t.team.avatar}
              </span>
              <h3 className="mt-1 text-xl">Schüler-Team: {t.team.nickname}</h3>
              <p className="mt-1 flex-1 text-sm">
                {i === 0 ? 'Spielt alle Level und schreibt den Antrag.' : 'Zweites Team zum Abstimmen. Dafür ein zweites Fenster oder Tablet nutzen.'}
                {session?.token === t.token && <b> (gerade angemeldet)</b>}
              </p>
              <button className="btn btn-orange mt-3" onClick={() => asTeam(t)}>
                Als {t.team.nickname} spielen
              </button>
            </motion.div>
          ))}
        </div>
        <p className="mt-3 text-sm text-navy/70">
          Hinweis: Das angemeldete Team merkt sich der Browser. Für zwei Teams gleichzeitig ein privates Fenster oder ein zweites Gerät nehmen.
        </p>

        <h2 className="mb-3 mt-10 text-3xl">Ablauf in 7 Schritten</h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card flex gap-4 p-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sun font-display text-2xl font-bold">{i + 1}</span>
              <div className="flex-1">
                <h3 className="text-lg">{s.title}</h3>
                <p className="text-sm">{s.text}</p>
                {s.to && (
                  <Link to={s.to} className="btn btn-ghost btn-sm mt-2" target={s.to.startsWith('/screen') ? '_blank' : undefined}>
                    {s.label} →
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link to="/" className="btn btn-ghost">
            ← Startseite
          </Link>
          <button className="btn btn-ghost" onClick={() => setConfirm(true)}>
            🔄 Demo zurücksetzen
          </button>
          <span className="text-sm text-navy/70">Setzt Teams, Anträge und Punkte auf den Anfangsstand zurück.</span>
        </div>
        {error && <p role="alert" className="mt-3 rounded-2xl bg-orange/20 p-3 font-semibold">{error}</p>}
      </Page>

      <Modal open={confirm} onClose={() => setConfirm(false)}>
        <h2 className="text-2xl">Demo wirklich zurücksetzen?</h2>
        <p className="mt-2">Alle Klassen, Teams, Anträge und Punkte werden gelöscht und die Demo-Daten neu angelegt. Die Spielinhalte bleiben.</p>
        <div className="mt-4 flex gap-3">
          <button className="btn btn-orange" disabled={busy} onClick={() => void reset()}>
            Ja, zurücksetzen
          </button>
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Abbrechen
          </button>
        </div>
      </Modal>
    </div>
  )
}
