import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Mascot } from '../components/art'
import { LEVEL_CARDS } from '../components/proposal'
import { Page, Spinner, StatusChip, Timeline } from '../components/ui'
import { api } from '../lib/api'
import { usePoll } from '../lib/hooks'
import { teacherStore, type TeacherCreds } from '../lib/session'
import type { ClassInfo, Proposal, TeacherOverview } from '../lib/types'

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="card flex min-h-[72px] w-full items-center gap-4 p-4 text-left"
    >
      <span className={`relative h-9 w-16 shrink-0 rounded-full transition ${on ? 'bg-teal' : 'bg-navy/25'}`}>
        <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${on ? 'left-8' : 'left-1'}`} />
      </span>
      <span>
        <span className="block font-display text-xl">{label}</span>
        <span className="block text-sm font-semibold text-navy/70">{hint}</span>
      </span>
    </button>
  )
}

function AnswerForm({ p, pin, done }: { p: Proposal; pin: string; done: () => void }) {
  const [status, setStatus] = useState<'accepted' | 'declined' | 'in_review'>('accepted')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  async function send(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await api(`/proposals/${p.id}/answer`, { pin, body: { status, reason } })
      setReason('')
      done()
    } catch (err) {
      setError((err as Error).message)
    }
  }
  return (
    <form onSubmit={send} className="mt-3 space-y-3 rounded-2xl bg-cream-200 p-4">
      <p className="font-display text-lg">📬 Antwort der Stelle eintragen</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Entscheidung">
        {(
          [
            ['accepted', '🎉 Angenommen'],
            ['declined', '💬 Abgelehnt'],
            ['in_review', '🔎 In Prüfung'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={status === key}
            onClick={() => setStatus(key)}
            className={`btn btn-sm ${status === key ? 'btn-navy' : 'btn-ghost'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="label" htmlFor={`reason-${p.id}`}>
        Begründung {status === 'in_review' ? '(freiwillig)' : '(Pflicht – auch bei einer Ablehnung)'}
      </label>
      <textarea id={`reason-${p.id}`} className="field resize-none" rows={3} maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Kindgerecht erklären: Warum so entschieden?" />
      {error && (
        <p role="alert" className="rounded-xl bg-orange/20 p-2 font-bold">
          {error}
        </p>
      )}
      <button className="btn btn-orange" disabled={status !== 'in_review' && reason.trim().length < 3}>
        Antwort senden
      </button>
    </form>
  )
}

function ProposalPanel({ p, pin, reload }: { p: Proposal; pin: string; reload: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [showLog, setShowLog] = useState(false)
  const lvl = p.responsible_level ? LEVEL_CARDS[p.responsible_level] : null
  const mayorEvents = (p.events ?? []).filter((e) => e.kind === 'mayor_chat')

  async function act(path: string) {
    setError(null)
    try {
      await api(`/proposals/${p.id}/${path}`, { pin, method: 'POST', body: {} })
      reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-2xl">
          {p.competence_icon ?? '📝'} {p.title}
        </h3>
        <StatusChip status={p.status} />
      </div>
      <p className="mt-1 text-base">
        <b>Problem:</b> {p.problem}
      </p>
      <p className="text-base">
        <b>Wunsch:</b> {p.wish}
      </p>
      <p className="mt-1 text-sm font-bold text-navy/70">{lvl ? `Zuständig laut Klasse: ${lvl.emoji} ${lvl.label}` : 'Zuständigkeit wird noch geklärt'} · Quorum {p.quorum} Klassen</p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {(p.status === 'draft' && p.responsible_level) || p.status === 'rejected_by_class' ? (
          <button className="btn btn-orange" onClick={() => void act('poll/open')}>
            🗳️ Antrag freigeben &amp; Abstimmung öffnen
          </button>
        ) : null}
        {p.status === 'draft' && !p.responsible_level && <span className="chip">Die Klasse klärt noch die Zuständigkeit</span>}
        {p.status === 'voting' && p.poll && (
          <>
            <span className="chip !bg-sun !text-lg">
              🗳️ {p.poll.votes_cast} von {p.poll.eligible} Geräten haben abgestimmt
            </span>
            <button className="btn btn-teal" onClick={() => void act('poll/close')}>
              ✅ Abstimmung schließen &amp; Ergebnis zeigen
            </button>
          </>
        )}
        {p.status === 'open_for_support' && (
          <span className="chip !bg-[#B7C7F5] !text-lg">
            📌 {p.support_count} von {p.quorum} Klassen unterstützen
          </span>
        )}
      </div>

      {p.result && (
        <p className="mt-3 rounded-2xl bg-cream-200 p-3 font-bold">
          Ergebnis der geheimen Wahl: {p.result.yes} Ja · {p.result.no} Nein · {p.result.abstain} Enthalten → {p.result.passed ? 'Mehrheit' : 'keine Mehrheit'}
        </p>
      )}
      {(p.status === 'submitted' || p.status === 'in_review') && <AnswerForm p={p} pin={pin} done={reload} />}
      {(p.status === 'accepted' || p.status === 'declined') && p.decision_reason && (
        <p className="mt-3 rounded-2xl bg-cream-200 p-3 font-semibold">
          <b>Begründung:</b> {p.decision_reason}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-orange/20 p-3 font-bold">
          {error}
        </p>
      )}
      <button className="btn btn-ghost btn-sm mt-3" onClick={() => setShowLog(!showLog)}>
        🕒 Zeitleiste &amp; KI-Verlauf {showLog ? 'verbergen' : 'zeigen'}
      </button>
      {showLog && p.events && (
        <div className="mt-3 rounded-2xl bg-cream-200 p-4">
          <Timeline events={p.events} />
          <p className="mt-3 text-sm font-bold text-navy/70">
            🤖 KI-Gespräche: {mayorEvents.length}. Aus Datenschutzgründen speichern wir nur Art und Länge, nicht den Text der Kinder.
          </p>
        </div>
      )}
    </article>
  )
}

function Dashboard({ creds, onLogout }: { creds: TeacherCreds; onLogout: () => void }) {
  const overview = usePoll(() => api<TeacherOverview>(`/classrooms/${creds.code}/teacher`, { pin: creds.pin }), 2000)
  const [error, setError] = useState<string | null>(null)

  if (overview.error && !overview.data) {
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <p className="font-display text-xl">{overview.error}</p>
        <button className="btn btn-orange mt-4" onClick={onLogout}>
          Neu anmelden
        </button>
      </div>
    )
  }
  if (!overview.data) return <Spinner />
  const { classroom, teams, proposals, devices } = overview.data
  const joinUrl = `${window.location.origin}/join?code=${classroom.join_code}`

  async function setting(body: Partial<Pick<ClassInfo, 'unlock_all' | 'level5_open'>>) {
    setError(null)
    try {
      await api(`/classrooms/${creds.code}/settings`, { pin: creds.pin, body })
      await overview.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-6 bg-navy p-6 text-cream">
          <div>
            <p className="font-display text-sm uppercase tracking-wide text-sun">
              {classroom.school} · Klasse {classroom.name}
            </p>
            <p className="font-display text-6xl font-bold tracking-[0.25em]" aria-label={`Klassencode ${classroom.join_code.split('').join(' ')}`}>
              {classroom.join_code}
            </p>
            <p className="mt-1 text-sm font-semibold text-cream/80">Beitritt: {joinUrl}</p>
          </div>
          <div className="ml-auto flex flex-wrap gap-3">
            <a href={`/screen/${classroom.join_code}`} target="_blank" rel="noreferrer" className="btn btn-sun">
              📽️ Beamer öffnen
            </a>
            <button className="btn btn-ghost" onClick={onLogout}>
              Abmelden
            </button>
          </div>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <Toggle label="Alle Level freischalten" hint="Für Demos oder wenn ein Team nicht warten soll" on={classroom.unlock_all} onChange={(v) => void setting({ unlock_all: v })} />
          <Toggle label="Level 5 freigeben" hint="Dann schreibt die Klasse ihren Antrag" on={classroom.level5_open} onChange={(v) => void setting({ level5_open: v })} />
        </div>
        {error && (
          <p role="alert" className="m-4 rounded-2xl bg-orange/20 p-3 font-bold">
            {error}
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-2xl">
          👥 Teams <span className="chip">{teams.length}</span> <span className="chip">{devices} Geräte</span>
        </h2>
        {teams.length === 0 && <p className="card p-4 font-semibold">Noch kein Team beigetreten. Lasst die Tablets den Code eingeben.</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {teams.map((t) => (
            <div key={t.id} className="card flex items-center gap-3 p-3">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-3xl" style={{ background: t.color }}>
                {t.avatar}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg leading-tight">
                  {t.nickname} · {t.xp} XP
                </p>
                <div className="mt-1 flex gap-1">
                  {['1', '2', '3', '4'].map((l) => {
                    const s = t.levels[l]
                    const pct = s && s.answered ? Math.round((s.correct / s.answered) * 100) : 0
                    return (
                      <div key={l} className="flex-1" title={s ? `Level ${l}: ${s.correct}/${s.answered} richtig` : `Level ${l}: noch nicht gespielt`}>
                        <div className="h-3 overflow-hidden rounded-full bg-cream-200">
                          <div className={`h-full ${pct >= 70 ? 'bg-teal' : 'bg-sun'}`} style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-center text-[11px] font-bold">L{l}</p>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-2xl">📝 Anträge der Klasse</h2>
        {proposals.length === 0 && <p className="card p-4 font-semibold">Noch kein Antrag. Gebt Level 5 frei, dann geht es los.</p>}
        <div className="grid gap-4">
          {proposals.map((p) => (
            <ProposalPanel key={p.id} p={p} pin={creds.pin} reload={() => void overview.reload()} />
          ))}
        </div>
      </section>

      <p className="card p-4 text-sm font-semibold">
        🔒 <b>Datenschutz:</b> Die Wahl ist geheim vor Mitschüler:innen und Lehrkraft (die Stimmen haben keinen Bezug zu Teams). Sie ist nicht geheim vor Administrator:innen, die den Server-Schlüssel
        und die Datenbank kontrollieren.
      </p>
    </div>
  )
}

export default function Teacher() {
  const [creds, setCreds] = useState<TeacherCreds | null>(teacherStore.get())
  const [mode, setMode] = useState<'login' | 'create'>('login')
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [name, setName] = useState('')
  const [school, setSchool] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ join_code: string; teacher_pin: string } | null>(null)

  async function login(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await api('/teacher/login', { body: { code: code.toUpperCase(), pin } })
      const c = { code: code.toUpperCase(), pin }
      teacherStore.set(c)
      setCreds(c)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const res = await api<{ join_code: string; teacher_pin: string }>('/classrooms', { body: { name, school_name: school || 'Meine Schule' } })
      setCreated(res)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <>
      <header className="bg-navy text-cream">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
          <Link to="/" className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-2xl" aria-label="Startseite">
            ←
          </Link>
          <h1 className="font-display text-2xl">🧑‍🏫 Lehrkraft</h1>
        </div>
      </header>
      <Page>
        {creds ? (
          <Dashboard
            creds={creds}
            onLogout={() => {
              teacherStore.clear()
              setCreds(null)
            }}
          />
        ) : created ? (
          <div className="card mx-auto max-w-lg p-8 text-center">
            <Mascot size={110} mood="cheer" className="mx-auto" />
            <h2 className="mt-2 text-3xl">Eure Klasse ist angelegt!</h2>
            <p className="mt-3 font-semibold">Klassencode für die Kinder:</p>
            <p className="font-display text-6xl font-bold tracking-[0.25em]">{created.join_code}</p>
            <p className="mt-3 font-semibold">Eure Lehrkraft-PIN (bitte notieren, sie wird nur jetzt gezeigt):</p>
            <p className="font-display text-5xl font-bold tracking-[0.3em] text-orange-dark">{created.teacher_pin}</p>
            <button
              className="btn btn-orange mt-6 w-full text-xl"
              onClick={() => {
                const c = { code: created.join_code, pin: created.teacher_pin }
                teacherStore.set(c)
                setCreds(c)
                setCreated(null)
              }}
            >
              Zur Lehrkraft-Ansicht →
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-lg">
            <div className="mb-4 flex gap-2">
              <button className={`btn flex-1 ${mode === 'login' ? 'btn-navy' : 'btn-ghost'}`} onClick={() => setMode('login')}>
                Anmelden
              </button>
              <button className={`btn flex-1 ${mode === 'create' ? 'btn-navy' : 'btn-ghost'}`} onClick={() => setMode('create')}>
                Neue Klasse
              </button>
            </div>
            {mode === 'login' ? (
              <form onSubmit={login} className="card space-y-4 p-6">
                <div>
                  <label className="label" htmlFor="t-code">
                    Klassencode
                  </label>
                  <input id="t-code" className="field text-center font-display text-3xl uppercase tracking-[0.3em]" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" />
                </div>
                <div>
                  <label className="label" htmlFor="t-pin">
                    Lehrkraft-PIN (4 Ziffern)
                  </label>
                  <input id="t-pin" className="field text-center font-display text-3xl tracking-[0.5em]" inputMode="numeric" type="password" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••" />
                </div>
                {error && (
                  <p role="alert" className="rounded-2xl bg-orange/20 p-3 font-bold">
                    {error}
                  </p>
                )}
                <button className="btn btn-orange w-full" disabled={code.length !== 6 || pin.length !== 4}>
                  Anmelden
                </button>
                <p className="text-center text-sm text-navy/70">Zum Ausprobieren: Code DEMO4B, PIN 1234</p>
              </form>
            ) : (
              <form onSubmit={create} className="card space-y-4 p-6">
                <div>
                  <label className="label" htmlFor="c-name">
                    Name der Klasse (z. B. 4b – bitte ohne Personennamen)
                  </label>
                  <input id="c-name" className="field" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="4b" />
                </div>
                <div>
                  <label className="label" htmlFor="c-school">
                    Name der Schule
                  </label>
                  <input id="c-school" className="field" maxLength={80} value={school} onChange={(e) => setSchool(e.target.value)} placeholder="Meine Schule" />
                </div>
                {error && (
                  <p role="alert" className="rounded-2xl bg-orange/20 p-3 font-bold">
                    {error}
                  </p>
                )}
                <button className="btn btn-orange w-full" disabled={!name.trim()}>
                  Klasse anlegen
                </button>
                <p className="text-center text-sm text-navy/70">Ihr bekommt einen 6-stelligen Klassencode und eine 4-stellige PIN.</p>
              </form>
            )}
          </div>
        )}
      </Page>
    </>
  )
}
