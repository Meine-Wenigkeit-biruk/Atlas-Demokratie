import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mascot, Scene } from '../components/art'
import { DecisionCard, LEVEL_CARDS, ResultCard, SupportMeter, VotingPrinciples } from '../components/proposal'
import { BadgeToast, Modal, Page, SpeakButton, Spinner, StatusChip, Timeline, TopBar } from '../components/ui'
import { api } from '../lib/api'
import { bigBurst } from '../lib/confetti'
import { usePoll } from '../lib/hooks'
import { useSession } from '../lib/session'
import { sfx } from '../lib/sound'
import type { BadgeInfo, Idea, Proposal, ProposalLevel } from '../lib/types'

const STEPS = ['Idee', 'Zuständig', 'Sichtweisen', 'Bürgermeister:in', 'Abstimmung', 'Antragswand', 'Antwort']

type DraftStep = 'level' | 'roles' | 'mayor' | 'wait'

function stepIndex(p: Proposal | null, draft: DraftStep): number {
  if (!p) return 0
  switch (p.status) {
    case 'draft':
      return draft === 'level' || !p.responsible_level ? 1 : draft === 'roles' ? 2 : draft === 'mayor' ? 3 : 4
    case 'voting':
    case 'rejected_by_class':
      return 4
    case 'open_for_support':
      return 5
    default:
      return 6
  }
}

function Stepper({ current }: { current: number }) {
  return (
    <ol className="mb-6 flex gap-1 overflow-x-auto pb-2" aria-label="Fortschritt in Level 5">
      {STEPS.map((s, i) => (
        <li key={s} className="flex min-w-[72px] flex-1 flex-col items-center gap-1 text-center">
          <span
            className={`grid h-11 w-11 place-items-center rounded-full font-display text-lg font-bold ${
              i < current ? 'bg-teal text-navy' : i === current ? 'bg-sun text-navy ring-4 ring-navy' : 'bg-cream-200 text-navy/70'
            }`}
          >
            {i < current ? '✓' : i + 1}
          </span>
          <span className={`text-xs font-bold leading-tight ${i === current ? 'text-navy' : 'text-navy/70'}`}>{s}</span>
        </li>
      ))}
    </ol>
  )
}

// --- Schritt 1: Problem finden ---------------------------------------------------------------

function IdeaStep({ token, onCreated }: { token: string; onCreated: (p: Proposal) => void }) {
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [title, setTitle] = useState('')
  const [problem, setProblem] = useState('')
  const [wish, setWish] = useState('')
  const [competenceId, setCompetenceId] = useState<number | null>(null)
  const [quorum, setQuorum] = useState(3)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<Idea[]>('/proposal-ideas').then(setIdeas).catch(() => undefined)
  }, [])

  async function create() {
    setBusy(true)
    setError(null)
    try {
      const p = await api<Proposal>('/proposals', { token, body: { title, problem, wish, competence_id: competenceId, quorum } })
      sfx.correct()
      onCreated(p)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const ready = title.trim().length >= 3 && problem.trim().length >= 3 && wish.trim().length >= 3
  return (
    <div className="space-y-5">
      <div className="card p-5">
        <h2 className="text-3xl">💡 Was soll sich ändern?</h2>
        <p className="mt-1 text-lg">Tippt auf eine Idee – oder schreibt selbst etwas. Ihr schreibt den Antrag als ganze Klasse.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ideas.map((idea) => (
            <motion.button
              key={idea.title}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                sfx.pop()
                setTitle(idea.title)
                setProblem(idea.problem)
                setWish(idea.wish)
                setCompetenceId(idea.competence_id)
              }}
              className={`tile-3d flex min-h-[110px] flex-col items-center justify-center gap-1 rounded-3xl bg-cream-200 p-3 text-center ${title === idea.title ? 'glow !bg-sun' : ''}`}
            >
              <span className="text-4xl">{idea.icon}</span>
              <span className="font-display text-base leading-tight">{idea.title}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <div className="card space-y-4 p-5">
        <p className="rounded-2xl bg-sun/40 p-3 font-bold">🙈 Schreibt keine Namen! Weder von Kindern noch von Lehrkräften.</p>
        {[
          { id: 'title', label: 'Wie heißt euer Antrag?', value: title, set: setTitle, max: 100, rows: 1 },
          { id: 'problem', label: 'Was ist das Problem?', value: problem, set: setProblem, max: 300, rows: 3 },
          { id: 'wish', label: 'Was wünscht ihr euch?', value: wish, set: setWish, max: 300, rows: 3 },
        ].map((f) => (
          <div key={f.id}>
            <label htmlFor={f.id} className="label">
              {f.label}
            </label>
            <textarea
              id={f.id}
              className="field resize-none"
              rows={f.rows}
              maxLength={f.max}
              value={f.value}
              onChange={(e) => {
                f.set(e.target.value)
                if (f.id === 'title') setCompetenceId(null)
              }}
            />
            <p className="text-right text-sm font-semibold text-navy/70">
              {f.value.length}/{f.max}
            </p>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <span className="font-display text-base">Unterstützer-Klassen nötig:</span>
          <button className="btn btn-ghost btn-sm !px-4" aria-label="weniger" onClick={() => setQuorum((q) => Math.max(1, q - 1))}>
            −
          </button>
          <span className="font-display text-2xl">{quorum}</span>
          <button className="btn btn-ghost btn-sm !px-4" aria-label="mehr" onClick={() => setQuorum((q) => Math.min(10, q + 1))}>
            +
          </button>
        </div>
        {error && (
          <p role="alert" className="rounded-2xl bg-orange/20 p-3 font-bold">
            {error}
          </p>
        )}
        <button className="btn btn-orange w-full text-xl" disabled={!ready || busy} onClick={() => void create()}>
          Weiter: Wer ist zuständig? →
        </button>
      </div>
    </div>
  )
}

// --- Schritt 2: Zuständigkeit ----------------------------------------------------------------

function LevelStep({ p, token, onDone }: { p: Proposal; token: string; onDone: () => void }) {
  const [hint, setHint] = useState<{ text: string; icon: string | null; level: ProposalLevel } | null>(null)
  const [busy, setBusy] = useState(false)

  async function choose(level: ProposalLevel, confirm = false) {
    setBusy(true)
    try {
      const res = await api<{ accepted: boolean; hint: string | null; hint_icon: string | null }>(`/proposals/${p.id}/level`, {
        token,
        body: { level, confirm },
      })
      if (res.accepted) {
        sfx.correct()
        setHint(null)
        onDone()
      } else {
        sfx.wrong()
        setHint({ text: res.hint ?? '', icon: res.hint_icon, level })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="card p-5">
        <h2 className="text-3xl">🧭 Wer ist dafür zuständig?</h2>
        <p className="mt-1 text-lg">
          Euer Antrag: <b>{p.title}</b>. Wer kann das wirklich entscheiden? Überlegt gemeinsam.
        </p>
        <div className="mt-2">
          <SpeakButton text={`Wer ist für euren Antrag ${p.title} zuständig? Die Schule, die Stadt, das Bundesland oder der Bund?`} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(LEVEL_CARDS) as ProposalLevel[]).map((key, i) => {
          const c = LEVEL_CARDS[key]
          return (
            <motion.button
              key={key}
              type="button"
              disabled={busy}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => void choose(key)}
              className="tile-3d flex min-h-[120px] items-center gap-4 rounded-3xl p-5 text-left"
              style={{ background: c.color }}
            >
              <span className="text-6xl">{c.emoji}</span>
              <span>
                <span className="block font-display text-2xl">{c.label}</span>
                <span className="block text-base font-bold text-navy/80">{c.body}</span>
              </span>
            </motion.button>
          )
        })}
      </div>
      <Modal open={hint !== null}>
        <div className="text-center">
          <Mascot size={100} mood="think" className="mx-auto" />
          <p className="text-5xl">{hint?.icon ?? '🤔'}</p>
          <h3 className="mt-1 text-2xl">Hmm, schaut noch einmal hin!</h3>
          <p className="mt-2 text-lg font-semibold">{hint?.text}</p>
          <div className="mt-2 flex justify-center">{hint && <SpeakButton text={hint.text} />}</div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button className="btn btn-orange" onClick={() => setHint(null)}>
              Andere Stelle wählen
            </button>
            <button className="btn btn-ghost" onClick={() => hint && void choose(hint.level, true)}>
              Trotzdem so lassen
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// --- Schritt 3: Perspektivwechsel -------------------------------------------------------------

const ROLES = [
  { emoji: '🏠', title: 'Anwohner:in', text: 'Aus meiner Sicht: Ich wohne gleich nebenan. Wird es danach lauter oder leiser? Das möchte ich vorher wissen.' },
  { emoji: '♿', title: 'Kind im Rollstuhl', text: 'Aus meiner Sicht: Ich brauche genug Platz und keine hohen Stufen. Komme ich da gut hin?' },
  { emoji: '🧑‍🏫', title: 'Lehrkraft', text: 'Aus meiner Sicht: Ich möchte, dass alle Kinder sicher sind. Wer passt auf, wenn etwas Neues entsteht?' },
  { emoji: '🏦', title: 'Stadtkasse', text: 'Aus meiner Sicht: Alles kostet Geld. Wofür geben wir es aus, wenn es nur einmal reicht?' },
]

function RolesStep({ onNext }: { onNext: () => void }) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  return (
    <div className="space-y-5">
      <div className="card p-5">
        <h2 className="text-3xl">🎭 Wechselt die Sichtweise</h2>
        <p className="mt-1 text-lg">Tippt auf die Karten. Wie sehen andere Menschen euren Antrag? So wird ein Antrag stärker.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {ROLES.map((r, i) => {
          const isOpen = open.has(i)
          return (
            <motion.button
              key={r.title}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                sfx.pop()
                setOpen((s) => new Set(s).add(i))
              }}
              className={`tile-3d min-h-[150px] rounded-3xl p-5 text-left ${isOpen ? 'bg-white' : 'bg-sun'}`}
            >
              <motion.div key={String(isOpen)} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }}>
                <p className="text-5xl">{r.emoji}</p>
                <p className="font-display text-2xl">{r.title}</p>
                <p className="mt-1 text-lg font-semibold leading-snug">{isOpen ? r.text : 'Tippen zum Umdrehen'}</p>
              </motion.div>
            </motion.button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-orange text-xl" onClick={onNext}>
          Weiter zur Bürgermeister:in →
        </button>
        <button className="btn btn-ghost" onClick={onNext}>
          Überspringen
        </button>
      </div>
    </div>
  )
}

// --- Schritt 4: Bürgermeister:in (KI mit Fallback) --------------------------------------------

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  source?: 'ollama' | 'fallback'
}

const QUICK = ['Warum ist das wichtig für uns?', 'Wie kann die Stadt helfen?', 'Wer entscheidet das wirklich?', 'Was kostet das ungefähr?']

function MayorStep({ p, token, onNext, onBackToLevel, onBadge }: { p: Proposal; token: string; onNext: () => void; onBackToLevel: () => void; onBadge: (b: BadgeInfo[]) => void }) {
  const intro = `Guten Tag! Ich bin die Bürgermeisterin von Beispielstadt. Ihr möchtet etwas ändern: „${p.title}“. Erzählt mir mehr!`
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [redirect, setRedirect] = useState<{ label: string; explanation: string } | null>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chat, busy])

  async function send(content: string) {
    const msg = content.trim()
    if (!msg || busy) return
    const history: ChatMsg[] = [...chat, { role: 'user', content: msg }]
    setChat(history)
    setText('')
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ reply: string; source: 'ollama' | 'fallback'; redirect: { label: string; explanation: string } | null }>(
        `/proposals/${p.id}/mayor-chat`,
        { token, body: { messages: history.slice(-6).map(({ role, content: c }) => ({ role, content: c })) } },
      )
      setChat([...history, { role: 'assistant', content: res.reply, source: res.source }])
      setRedirect(res.redirect)
      sfx.pop()
      if (history.length === 1) onBadge([{ code: 'mayor_talk', title: 'Rathaus-Gespräch', description: '', icon: '🎙️' }])
    } catch (e) {
      setError((e as Error).message)
      setChat(chat) // Nachricht zurücknehmen, damit sie bearbeitet werden kann
      setText(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-3xl">🎙️ Gespräch mit der Bürgermeisterin</h2>
        <p className="mt-1 text-lg">Sie prüft, ob die Stadt zuständig ist, und nennt ein Hindernis. Entscheiden darf sie nichts.</p>
      </div>

      <div className="card max-h-[48vh] space-y-3 overflow-y-auto p-4">
        <Bubble who="mayor" text={intro} />
        {chat.map((m, i) => (
          <Bubble key={i} who={m.role === 'user' ? 'kids' : 'mayor'} text={m.content} source={m.source} />
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-lg font-bold text-navy/70" role="status">
            <span className="text-3xl">🧑‍💼</span>
            <span className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="h-3 w-3 rounded-full bg-navy/50" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }} />
              ))}
            </span>
            denkt nach …
          </div>
        )}
        <div ref={end} />
      </div>

      <AnimatePresence>
        {redirect && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card border-4 border-sun p-4">
            <p className="font-display text-xl">📮 Die richtige Adresse: {redirect.label}</p>
            <p className="text-base font-semibold">{redirect.explanation}</p>
            <button className="btn btn-sun btn-sm mt-2" onClick={onBackToLevel}>
              Zuständigkeit ändern
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button key={q} className="chip !min-h-[48px] !bg-cream-200 !text-base hover:!bg-sun" disabled={busy} onClick={() => void send(q)}>
              {q}
            </button>
          ))}
        </div>
        <p className="text-sm font-bold text-navy/80">🙈 Schreibt keine Namen.</p>
        <div className="flex gap-2">
          <textarea
            className="field resize-none"
            rows={2}
            maxLength={300}
            value={text}
            placeholder="Eure Antwort …"
            aria-label="Nachricht an die Bürgermeisterin"
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn btn-orange" disabled={busy || !text.trim()} onClick={() => void send(text)}>
            Senden
          </button>
        </div>
        <p className="text-right text-sm font-semibold text-navy/70">{text.length}/300</p>
        {error && (
          <p role="alert" className="rounded-2xl bg-orange/20 p-3 font-bold">
            {error}
          </p>
        )}
      </div>

      <button className="btn btn-orange w-full text-xl" onClick={onNext}>
        Weiter zur Abstimmung →
      </button>
    </div>
  )
}

function Bubble({ who, text, source }: { who: 'mayor' | 'kids'; text: string; source?: 'ollama' | 'fallback' }) {
  const mayor = who === 'mayor'
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex items-end gap-2 ${mayor ? '' : 'flex-row-reverse'}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-cream-200 text-3xl">{mayor ? '🧑‍💼' : '🧒'}</span>
      <div className={`max-w-[82%] rounded-3xl px-4 py-3 text-lg font-semibold leading-snug ${mayor ? 'rounded-bl-md bg-cream-200' : 'rounded-br-md bg-teal/30'}`}>
        {text}
        {mayor && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <SpeakButton text={text} />
            {source && <span className="text-xs font-bold text-navy/70">{source === 'ollama' ? '🤖 Antwort der lokalen KI' : '📝 Vorgefertigte Antwort'}</span>}
          </div>
        )}
      </div>
    </motion.div>
  )
}

// --- Schritt 5: Geheime Abstimmung ------------------------------------------------------------

function WaitCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="card p-8 text-center">
      <Mascot size={120} mood="think" className="mx-auto" />
      <h2 className="mt-2 text-3xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-lg font-semibold">{text}</p>
    </div>
  )
}

function VoteStep({ p, token, refresh }: { p: Proposal; token: string; refresh: () => Promise<void> }) {
  const [confirm, setConfirm] = useState<'yes' | 'no' | 'abstain' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const choices = [
    { key: 'yes' as const, label: 'Ja', emoji: '👍', color: '#1FB5A5' },
    { key: 'no' as const, label: 'Nein', emoji: '👎', color: '#FF7F3F' },
    { key: 'abstain' as const, label: 'Enthalten', emoji: '🤷', color: '#B7C7F5' },
  ]

  async function vote(choice: 'yes' | 'no' | 'abstain') {
    setBusy(true)
    try {
      await api(`/proposals/${p.id}/poll/vote`, { token, body: { choice } })
      sfx.correct()
      setConfirm(null)
      await refresh()
    } catch (e) {
      setError((e as Error).message)
      setConfirm(null)
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  if (p.my_vote_cast) {
    return (
      <div className="space-y-4">
        <WaitCard title="Eure Stimme ist abgegeben! 🤫" text="Sie ist geheim. Niemand sieht, was ihr gewählt habt. Wartet, bis die Lehrkraft die Wahl schließt." />
        {p.poll && (
          <p className="card p-4 text-center font-display text-xl">
            🗳️ {p.poll.votes_cast} von {p.poll.eligible} Geräten haben abgestimmt
          </p>
        )}
      </div>
    )
  }
  return (
    <div className="space-y-5">
      <div className="card p-5">
        <h2 className="text-3xl">🗳️ Geheime Abstimmung</h2>
        <p className="mt-1 text-lg">
          Soll der Antrag <b>„{p.title}“</b> an die Antragswand? Jedes Gerät hat <b>eine</b> Stimme. Niemand sieht, was ihr wählt.
        </p>
        <div className="mt-2">
          <SpeakButton text={`Geheime Abstimmung. Soll der Antrag ${p.title} an die Antragswand? Ja, Nein oder Enthalten.`} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {choices.map((c) => (
          <motion.button
            key={c.key}
            type="button"
            whileTap={{ scale: 0.95 }}
            whileHover={{ y: -4 }}
            onClick={() => setConfirm(c.key)}
            className="tile-3d flex min-h-[150px] flex-col items-center justify-center gap-1 rounded-3xl p-4"
            style={{ background: c.color }}
          >
            <span className="text-6xl">{c.emoji}</span>
            <span className="font-display text-3xl">{c.label}</span>
          </motion.button>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-2xl bg-orange/20 p-3 font-bold">
          {error}
        </p>
      )}
      <Modal open={confirm !== null}>
        <div className="text-center">
          <p className="text-6xl">{choices.find((c) => c.key === confirm)?.emoji}</p>
          <h3 className="mt-2 text-2xl">Wirklich „{choices.find((c) => c.key === confirm)?.label}“?</h3>
          <p className="mt-1 text-lg font-semibold">Ihr könnt nur einmal abstimmen. Danach ist es geheim.</p>
          <div className="mt-4 flex justify-center gap-3">
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>
              Zurück
            </button>
            <button className="btn btn-orange" disabled={busy} onClick={() => confirm && void vote(confirm)}>
              Stimme abgeben
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// --- Schritt 6/7: Antragswand und Antwort -----------------------------------------------------

function WallStep({ p }: { p: Proposal }) {
  const prev = useRef(p.status)
  useEffect(() => {
    if (prev.current !== p.status && (p.status === 'submitted' || p.status === 'accepted')) {
      sfx.levelUp()
      bigBurst()
    }
    prev.current = p.status
  }, [p.status])
  return (
    <div className="space-y-5">
      {p.result && <ResultCard proposal={p} />}
      {p.result && <VotingPrinciples />}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-3xl">📌 Eure Antragswand</h2>
          <StatusChip status={p.status} />
        </div>
        {p.status === 'open_for_support' && <p className="mt-1 text-lg">Andere Klassen können euren Antrag jetzt unterstützen. Bei {p.quorum} Klassen wird er eingereicht.</p>}
        {(p.status === 'submitted' || p.status === 'in_review') && <p className="mt-1 text-lg font-bold">🎉 Quorum erreicht! Euer Antrag ist eingereicht. Jetzt antwortet die Stelle.</p>}
        <div className="mt-4">
          <SupportMeter count={p.support_count} quorum={p.quorum} />
        </div>
        <Link to="/wall" className="btn btn-navy mt-4">
          Zur ganzen Antragswand →
        </Link>
      </div>
      <DecisionCard proposal={p} />
      {p.events && (
        <div className="card p-5">
          <h3 className="mb-3 text-2xl">🕒 Zeitleiste – alles ist sichtbar</h3>
          <Timeline events={p.events} />
        </div>
      )}
    </div>
  )
}

// --- Hauptseite -------------------------------------------------------------------------------

export default function Level5() {
  const { me, session, reload } = useSession()
  const token = session?.token ?? ''
  const [activeId, setActiveId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState<DraftStep>('roles')
  const [toast, setToast] = useState<BadgeInfo[]>([])

  useEffect(() => {
    void reload()
    const id = window.setInterval(() => void reload(), 4000)
    return () => window.clearInterval(id)
  }, [reload])

  const open = me?.classroom.level5_open ?? false
  const list = usePoll(() => api<Proposal[]>('/my-proposals', { token }), 2500, open)
  const detail = usePoll(
    () => (activeId ? api<Proposal>(`/proposals/${activeId}`, { token }) : Promise.resolve(null)),
    2000,
    open && activeId !== null,
  )

  const proposals = list.data
  useEffect(() => {
    if (activeId === null && proposals && proposals.length > 0) setActiveId(proposals[0].id)
  }, [proposals, activeId])

  if (!me) return <Spinner />
  const p = detail.data && detail.data.id === activeId ? detail.data : null

  async function refresh() {
    await Promise.all([detail.reload(), list.reload()])
  }

  let body
  if (!open) {
    body = (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <Mascot size={130} mood="think" className="mx-auto" />
        <h2 className="mt-2 text-3xl">Level 5 ist noch zu</h2>
        <p className="mt-2 text-lg font-semibold">Die Lehrkraft gibt dieses Level frei, wenn die ganze Klasse bereit ist. Dann schreibt ihr zusammen einen echten Antrag!</p>
        <Link to="/play" className="btn btn-orange mt-5">
          Zurück zur Reise
        </Link>
      </div>
    )
  } else if (creating || (proposals && proposals.length === 0)) {
    body = (
      <>
        <Stepper current={0} />
        <IdeaStep
          token={token}
          onCreated={(created) => {
            setActiveId(created.id)
            setCreating(false)
            setDraft('level')
            void list.reload()
            setToast([{ code: 'proposer', title: 'Ideen-Macher', description: '', icon: '💡' }])
            void reload()
          }}
        />
      </>
    )
  } else if (!p) {
    body = <Spinner />
  } else {
    const idx = stepIndex(p, draft)
    let step
    if (p.status === 'draft' || p.status === 'rejected_by_class') {
      if (p.status === 'rejected_by_class') {
        step = (
          <div className="space-y-5">
            {p.result && <ResultCard proposal={p} />}
            <div className="card p-5 text-center">
              <p className="text-lg font-semibold">Ihr könnt die Zuständigkeit noch einmal prüfen. Dann öffnet die Lehrkraft eine neue Abstimmung.</p>
              <button
                className="btn btn-orange mt-3"
                onClick={() => {
                  setDraft('level')
                }}
              >
                Zuständigkeit prüfen
              </button>
            </div>
            {draft === 'level' && <LevelStep p={p} token={token} onDone={() => { setDraft('wait'); void refresh() }} />}
            {draft === 'wait' && <WaitCard title="Wartet auf die Lehrkraft" text="Sie öffnet gleich eine neue Abstimmung." />}
          </div>
        )
      } else if (draft === 'level' || !p.responsible_level) {
        step = <LevelStep p={p} token={token} onDone={() => { setDraft('roles'); void refresh() }} />
      } else if (draft === 'roles') {
        step = <RolesStep onNext={() => setDraft('mayor')} />
      } else if (draft === 'mayor') {
        step = <MayorStep p={p} token={token} onNext={() => setDraft('wait')} onBackToLevel={() => setDraft('level')} onBadge={setToast} />
      } else {
        step = (
          <div className="space-y-4">
            <WaitCard title="Bereit für die Abstimmung!" text="Sagt der Lehrkraft Bescheid. Sie öffnet jetzt die geheime Abstimmung – dann erscheint hier die Auswahl." />
            <button className="btn btn-ghost" onClick={() => setDraft('mayor')}>
              ← Nochmal mit der Bürgermeisterin sprechen
            </button>
          </div>
        )
      }
    } else if (p.status === 'voting') {
      step = <VoteStep p={p} token={token} refresh={refresh} />
    } else {
      step = <WallStep p={p} />
    }

    body = (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(proposals ?? []).map((x) => (
            <button
              key={x.id}
              className={`chip !min-h-[48px] !text-base ${x.id === activeId ? '!bg-sun ring-2 ring-navy' : ''}`}
              onClick={() => {
                setActiveId(x.id)
                setDraft(x.responsible_level ? 'roles' : 'level')
              }}
            >
              {x.competence_icon ?? '📝'} {x.title.slice(0, 26)}
            </button>
          ))}
          <button className="btn btn-ghost btn-sm !min-h-[48px]" onClick={() => setCreating(true)}>
            ➕ Neuer Antrag
          </button>
        </div>
        <Stepper current={idx} />
        <div className="card mb-5 flex flex-wrap items-center gap-3 p-4">
          <span className="text-4xl">{p.competence_icon ?? '📝'}</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl leading-tight">{p.title}</p>
            <p className="text-base font-semibold text-navy/80">
              {p.responsible_level ? `Zuständig: ${LEVEL_CARDS[p.responsible_level].label}` : 'Zuständigkeit noch offen'}
            </p>
          </div>
          <StatusChip status={p.status} />
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={`${p.status}-${draft}`} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
            {step}
          </motion.div>
        </AnimatePresence>
      </>
    )
  }

  return (
    <>
      <TopBar back="/play" />
      <Scene kind="schule" height={140} className="border-b-4 border-navy/10">
        <div className="relative mx-auto flex h-full max-w-5xl items-end px-4 pb-3">
          <div className="rounded-2xl bg-white/85 px-4 py-2 shadow-card backdrop-blur">
            <p className="font-display text-sm font-medium text-orange-dark">Level 5 · Alle zusammen</p>
            <h1 className="font-display text-3xl leading-none">Meine Schule</h1>
          </div>
        </div>
      </Scene>
      <Page>{body}</Page>
      <BadgeToast badges={toast} onDone={() => setToast([])} />
    </>
  )
}
