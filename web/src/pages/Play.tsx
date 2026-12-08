import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { GOV_META, Mascot, Scene } from '../components/art'
import { TileMap } from '../components/TileMap'
import { BadgeToast, ErrorNote, Modal, Page, SpeakButton, Spinner, TopBar } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { bigBurst, burst } from '../lib/confetti'
import { useSession } from '../lib/session'
import { sfx } from '../lib/sound'
import { stopSpeaking } from '../lib/tts'
import type { AnswerResult, BadgeInfo, LevelMap, Question } from '../lib/types'

const KINDS = ['europa', 'deutschland', 'hessen', 'stadt'] as const
const TITLES = ['Europa', 'Deutschland', 'Hessen', 'Meine Stadt']
const OPTION_COLORS = ['#FFB38A', '#8EDCD3', '#FFE08A', '#B7C7F5']
const CHEERS = ['Super gemacht!', 'Genau richtig!', 'Klasse!', 'Du bist ein Profi!', 'Das war richtig!']
const SOFT = ['Fast! Schau mal:', 'Nicht schlimm! Merk dir das:', 'Gut versucht! So ist es:']

function instruction(q: Question): string {
  if (q.type === 'pick_region') return 'Tippe auf die Karte'
  if (q.type === 'who_decides') return 'Wer entscheidet das?'
  return 'Welche Antwort stimmt?'
}

export default function Play() {
  const { level: levelParam } = useParams()
  const level = Number(levelParam)
  const nav = useNavigate()
  const { me, session, reload } = useSession()
  const token = session?.token ?? null

  const [question, setQuestion] = useState<Question | null | undefined>(undefined)
  const [map, setMap] = useState<LevelMap | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [picked, setPicked] = useState<string | number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<BadgeInfo[]>([])
  const [levelUp, setLevelUp] = useState<number[] | null>(null)
  const [streak, setStreak] = useState(0)
  const startedAt = useRef(performance.now())

  const hasMap = level >= 1 && level <= 3

  const load = useCallback(async () => {
    setError(null)
    setResult(null)
    setPicked(null)
    stopSpeaking()
    try {
      const [q, m] = await Promise.all([
        api<{ question: Question | null }>(`/levels/${level}/question`, { token }),
        hasMap ? api<LevelMap>(`/levels/${level}/map`, { token }) : Promise.resolve(null),
      ])
      setQuestion(q.question)
      setMap(m)
      startedAt.current = performance.now()
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setLocked(true)
      else setError((e as Error).message)
    }
  }, [level, token, hasMap])

  useEffect(() => {
    void load()
  }, [load])

  const solved = useMemo(() => new Set(map?.solved ?? []), [map])

  async function submit(given: Record<string, unknown>, pick: string | number) {
    if (!question || result || busy) return
    setBusy(true)
    setPicked(pick)
    try {
      const res = await api<AnswerResult>('/answers', {
        token,
        body: { question_id: question.id, given, response_ms: Math.round(performance.now() - startedAt.current) },
      })
      setResult(res)
      setStreak(res.streak)
      if (res.correct) {
        sfx.correct()
        burst()
      } else {
        sfx.wrong()
      }
      if (res.new_badges.length) setToast(res.new_badges)
      if (hasMap) api<LevelMap>(`/levels/${level}/map`, { token }).then(setMap).catch(() => undefined)
      void reload()
    } catch (e) {
      setError((e as Error).message)
      setPicked(null)
    } finally {
      setBusy(false)
    }
  }

  function next() {
    if (result && result.newly_unlocked.length > 0 && levelUp === null) {
      sfx.levelUp()
      bigBurst()
      setLevelUp(result.newly_unlocked)
      return
    }
    void load()
  }

  if (!Number.isInteger(level) || level < 1 || level > 5) return <Navigate to="/play" replace />
  if (level === 5) return <Navigate to="/level5" replace />

  const meta = { kind: KINDS[level - 1], title: TITLES[level - 1] }
  const lvlProgress = me?.progress.levels.find((l) => l.level === level)

  return (
    <>
      <TopBar back="/play" />
      <Scene kind={meta.kind} height={150} className="border-b-4 border-navy/10">
        <div className="relative mx-auto flex h-full max-w-5xl items-end justify-between px-4 pb-3">
          <div className="rounded-2xl bg-white/85 px-4 py-2 shadow-card backdrop-blur">
            <p className="font-display text-sm font-medium text-orange-dark">Level {level}</p>
            <h1 className="font-display text-3xl leading-none">{meta.title}</h1>
          </div>
          <div className="flex gap-2">
            {lvlProgress && (
              <span className="chip !bg-white/90 shadow">
                ✔ {lvlProgress.correct}/{lvlProgress.answered}
              </span>
            )}
            {streak >= 2 && <span className="chip !bg-sun shadow">🔥 Serie {streak}</span>}
          </div>
        </div>
      </Scene>

      <Page>
        {error && <ErrorNote message={error} onRetry={() => void load()} />}
        {locked && (
          <div className="card mx-auto max-w-md p-8 text-center">
            <p className="text-6xl">🔒</p>
            <h2 className="mt-2 text-2xl">Dieses Level ist noch gesperrt</h2>
            <p className="mt-1">Schafft 70 % im Level davor, dann geht es hier weiter.</p>
            <Link to="/play" className="btn btn-orange mt-5">
              Zurück zur Reise
            </Link>
          </div>
        )}
        {!error && !locked && question === undefined && <Spinner label="Frage wird geholt …" />}
        {!error && !locked && question === null && (
          <div className="card mx-auto max-w-md p-8 text-center">
            <Mascot size={110} mood="cheer" className="mx-auto" />
            <h2 className="mt-2 text-2xl">Alle Fragen gespielt!</h2>
            <Link to="/play" className="btn btn-orange mt-5">
              Zurück zur Reise
            </Link>
          </div>
        )}

        {question && !locked && (
          <motion.div key={question.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-56">
            <div className="card flex flex-wrap items-center gap-4 p-5">
              {question.type === 'who_decides' && (
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-cream-200 text-5xl">{question.icon ?? '❓'}</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-medium uppercase tracking-wide text-orange-dark">{instruction(question)}</p>
                <h2 className="text-2xl leading-snug sm:text-3xl">{question.prompt}</h2>
              </div>
              <SpeakButton text={question.type === 'who_decides' ? `Wer entscheidet das? ${question.prompt}` : question.prompt} />
            </div>

            {question.type === 'pick_region' && map && (
              <TileMap
                tiles={map.tiles}
                solved={solved}
                flags={level === 1}
                disabled={!!result || busy}
                reveal={result ? (result.correct_answer.region_ids ?? []) : []}
                wrong={result && !result.correct ? (picked as number) : null}
                onPick={(id) => void submit({ region_id: id }, id)}
                maxWidth={level === 3 ? 520 : 680}
              />
            )}

            {question.type === 'mcq' && Array.isArray(question.options) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {question.options.map((opt, i) => {
                  const isCorrect = result?.correct_answer.index === i
                  const isWrong = result && picked === i && !result.correct
                  return (
                    <motion.button
                      key={opt}
                      type="button"
                      disabled={!!result || busy}
                      onClick={() => void submit({ index: i }, i)}
                      animate={isWrong ? { x: [0, -8, 8, -6, 6, 0] } : isCorrect ? { scale: [1, 1.05, 1] } : {}}
                      whileTap={{ scale: 0.97 }}
                      className={`tile-3d flex min-h-[84px] items-center gap-4 rounded-3xl p-4 text-left font-display text-xl ${isCorrect ? 'glow' : ''} ${result && !isCorrect ? 'opacity-60' : ''}`}
                      style={{ background: OPTION_COLORS[i % 4] }}
                    >
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy text-xl text-cream">{'ABCD'[i]}</span>
                      <span>{opt}</span>
                      {isCorrect && <span className="ml-auto text-3xl">✅</span>}
                    </motion.button>
                  )
                })}
              </div>
            )}

            {question.type === 'who_decides' && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {(question.options as string[]).map((key) => {
                  const g = GOV_META[key]
                  const isCorrect = result?.correct_answer.level === key
                  const isWrong = result && picked === key && !result.correct
                  return (
                    <motion.button
                      key={key}
                      type="button"
                      disabled={!!result || busy}
                      onClick={() => void submit({ level: key }, key)}
                      animate={isWrong ? { x: [0, -8, 8, -6, 6, 0] } : isCorrect ? { scale: [1, 1.07, 1] } : {}}
                      whileTap={{ scale: 0.96 }}
                      className={`tile-3d flex min-h-[130px] flex-col items-center justify-center gap-1 rounded-3xl p-3 text-center ${isCorrect ? 'glow' : ''} ${result && !isCorrect ? 'opacity-60' : ''}`}
                      style={{ background: g.color }}
                    >
                      <span className="text-5xl">{g.emoji}</span>
                      <span className="font-display text-lg leading-tight">{g.label}</span>
                      <span className="text-xs font-bold text-navy/80">{g.sub}</span>
                    </motion.button>
                  )
                })}
              </div>
            )}
          </motion.div>
        )}
      </Page>

      <AnimatePresence>
        {result && (
          <motion.section
            initial={{ y: 260 }}
            animate={{ y: 0 }}
            exit={{ y: 260 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            className={`fixed inset-x-0 bottom-0 z-40 border-t-4 border-navy/15 shadow-[0_-12px_40px_-12px_rgba(27,42,73,.5)] ${result.correct ? 'bg-[#CDEFE9]' : 'bg-[#FFE3CF]'}`}
            aria-live="polite"
          >
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-4">
              <Mascot size={78} mood={result.correct ? 'cheer' : 'think'} className="shrink-0" />
              <div className="min-w-[220px] flex-1">
                <h3 className="font-display text-2xl">{result.correct ? CHEERS[result.xp % CHEERS.length] : SOFT[result.xp % SOFT.length]}</h3>
                {result.correct ? (
                  <div className="mt-1 flex flex-wrap gap-2">
                    <span className="chip !bg-white">+{result.points.base} Punkte</span>
                    {result.points.time > 0 && <span className="chip !bg-white">⚡ +{result.points.time} schnell</span>}
                    {result.points.streak > 0 && <span className="chip !bg-sun">🔥 +{result.points.streak} Serie</span>}
                  </div>
                ) : (
                  (result.correct_answer.labels?.length || result.correct_answer.label || result.correct_answer.level) && (
                    <p className="font-bold">
                      Richtig ist:{' '}
                      {result.correct_answer.label ??
                        (result.correct_answer.level ? GOV_META[result.correct_answer.level]?.label : result.correct_answer.labels?.slice(0, 4).join(', '))}
                    </p>
                  )
                )}
                <p className="mt-1 text-lg leading-snug">{result.explanation}</p>
              </div>
              <div className="flex flex-col gap-2">
                <SpeakButton text={result.explanation} label="Vorlesen" />
                <button className="btn btn-orange" onClick={next} autoFocus>
                  Weiter →
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <BadgeToast badges={toast} onDone={() => setToast([])} />

      <Modal open={levelUp !== null}>
        <div className="text-center">
          <Mascot size={130} mood="cheer" className="mx-auto" />
          <h2 className="mt-2 text-3xl">🎉 Level geschafft!</h2>
          <p className="mt-2 text-lg font-semibold">
            Ihr habt mindestens 70 % richtig. {levelUp?.includes(5) ? 'Level 5 gibt die Lehrkraft frei.' : `Level ${levelUp?.[0]} ist jetzt offen!`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              className="btn btn-ghost"
              onClick={() => {
                setLevelUp(null)
                void load()
              }}
            >
              Hier weiterspielen
            </button>
            <button className="btn btn-orange" onClick={() => nav('/play')}>
              Zur Reise →
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}
