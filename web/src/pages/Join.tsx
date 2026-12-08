import { motion } from 'framer-motion'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Mascot } from '../components/art'
import { ErrorNote, Page, Spinner } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { sfx } from '../lib/sound'
import { useSession } from '../lib/session'
import type { AvatarCatalog, ClassPublic, Team } from '../lib/types'

/** Beitreten: Klassencode, dann Tier und Farbe wählen. Keine Namen, kein Konto. */
export default function Join() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { login } = useSession()
  const [code, setCode] = useState((params.get('code') ?? '').toUpperCase())
  const [klass, setKlass] = useState<ClassPublic | null>(null)
  const [catalog, setCatalog] = useState<AvatarCatalog | null>(null)
  const [animal, setAnimal] = useState('fuchs')
  const [color, setColor] = useState('orange')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<AvatarCatalog>('/avatars').then(setCatalog).catch((e: Error) => setError(e.message))
  }, [])

  async function lookup(e?: FormEvent) {
    e?.preventDefault()
    setError(null)
    setBusy(true)
    try {
      setKlass(await api<ClassPublic>(`/classrooms/${code.trim().toUpperCase()}`))
      sfx.pop()
    } catch (err) {
      setKlass(null)
      setError(err instanceof ApiError && err.status === 404 ? 'Diesen Klassencode gibt es nicht. Schau noch einmal auf die Tafel.' : (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function join() {
    if (!klass) return
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ token: string; team: Team }>(`/classrooms/${klass.join_code}/teams`, { body: { animal, color } })
      login({ token: res.token, team: res.team, code: klass.join_code })
      nav('/play')
    } catch (err) {
      setError((err as Error).message)
      setKlass(await api<ClassPublic>(`/classrooms/${klass.join_code}`).catch(() => klass))
    } finally {
      setBusy(false)
    }
  }

  if (!catalog && !error) return <Spinner />
  const animalObj = catalog?.animals.find((a) => a.key === animal)
  const colorObj = catalog?.colors.find((c) => c.key === color)
  const taken = (a: string, c: string) => {
    const an = catalog?.animals.find((x) => x.key === a)
    const co = catalog?.colors.find((x) => x.key === c)
    return !!klass?.taken.some((t) => t.avatar === an?.emoji && t.color === co?.hex)
  }

  return (
    <div className="min-h-screen">
      <div className="bg-navy px-4 py-3 text-cream">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <Link to="/" className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-2xl" aria-label="Zurück">
            ←
          </Link>
          <h1 className="font-display text-2xl">Los geht’s!</h1>
        </div>
      </div>
      <Page>
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 flex items-end gap-4">
            <Mascot size={96} mood="happy" />
            <div className="card relative flex-1 p-4 text-lg font-semibold">
              {klass ? 'Wähle dein Tier und deine Farbe. Euer Team bekommt einen Tiernamen – echte Namen brauchen wir nicht!' : 'Hallo! Gib den Klassencode ein, den eure Lehrkraft an die Tafel geschrieben hat.'}
            </div>
          </div>

          {!klass && (
            <form onSubmit={lookup} className="card p-6">
              <label htmlFor="code" className="label">
                Klassencode (6 Zeichen)
              </label>
              <input
                id="code"
                className="field text-center font-display text-4xl uppercase tracking-[0.35em]"
                value={code}
                maxLength={6}
                autoFocus
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="ABC123"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              {error && (
                <p role="alert" className="mt-3 rounded-2xl bg-orange/20 p-3 font-semibold">
                  {error}
                </p>
              )}
              <button className="btn btn-orange mt-5 w-full text-xl" disabled={code.trim().length !== 6 || busy}>
                Weiter →
              </button>
              <p className="mt-3 text-center text-sm text-navy/70">Zum Ausprobieren: DEMO4B</p>
            </form>
          )}

          {klass && catalog && (
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card p-5 sm:p-6">
              <p className="mb-4 text-center">
                <span className="chip">
                  🏫 {klass.school} · Klasse {klass.name}
                </span>
              </p>

              <div className="mb-5 flex items-center justify-center gap-4 rounded-3xl p-4" style={{ background: `${colorObj?.hex}33` }}>
                <motion.span
                  key={animal + color}
                  initial={{ scale: 0.5, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  className="grid h-24 w-24 place-items-center rounded-full text-6xl shadow-pop"
                  style={{ background: colorObj?.hex }}
                >
                  {animalObj?.emoji}
                </motion.span>
                <div>
                  <p className="text-sm font-bold text-navy/70">Euer Teamname</p>
                  <p className="font-display text-3xl">{preview(animalObj?.name, colorObj?.name, animal, color)}</p>
                </div>
              </div>

              <h2 className="label !text-lg">1. Wähle ein Tier</h2>
              <div className="mb-5 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {catalog.animals.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => {
                      setAnimal(a.key)
                      sfx.pop()
                    }}
                    aria-label={a.name}
                    aria-pressed={animal === a.key}
                    className={`grid aspect-square min-h-[56px] place-items-center rounded-2xl text-4xl transition ${
                      animal === a.key ? 'bg-sun shadow-pop ring-4 ring-navy' : 'bg-cream-200 hover:bg-cream-300'
                    }`}
                  >
                    {a.emoji}
                  </button>
                ))}
              </div>

              <h2 className="label !text-lg">2. Wähle eine Farbe</h2>
              <div className="mb-5 flex flex-wrap gap-3">
                {catalog.colors.map((c) => {
                  const isTaken = taken(animal, c.key)
                  return (
                    <button
                      key={c.key}
                      type="button"
                      disabled={isTaken}
                      onClick={() => {
                        setColor(c.key)
                        sfx.pop()
                      }}
                      aria-label={`${c.name}${isTaken ? ' (schon vergeben)' : ''}`}
                      aria-pressed={color === c.key}
                      className={`grid h-14 w-14 place-items-center rounded-full text-2xl shadow-pop transition disabled:opacity-30 ${
                        color === c.key ? 'ring-4 ring-navy ring-offset-2' : ''
                      }`}
                      style={{ background: c.hex }}
                    >
                      {color === c.key ? '✓' : ''}
                    </button>
                  )
                })}
              </div>

              {error && (
                <p role="alert" className="mb-3 rounded-2xl bg-orange/20 p-3 font-semibold">
                  {error}
                </p>
              )}
              <button className="btn btn-orange w-full text-xl" disabled={busy || taken(animal, color)} onClick={() => void join()}>
                {taken(animal, color) ? 'Schon vergeben – wähle anders' : '🚀 Los geht’s!'}
              </button>
              <button className="btn btn-ghost mt-3 w-full" onClick={() => setKlass(null)}>
                Anderer Klassencode
              </button>
            </motion.div>
          )}
          {error && !catalog && <ErrorNote message={error} />}
        </div>
      </Page>
    </div>
  )
}

// Spiegelt die Namensbildung des Servers nur für die Vorschau (der Server vergibt den echten Namen).
function preview(animalName?: string, colorName?: string, animal?: string, color?: string): string {
  if (!animalName || !colorName) return ''
  const gender: Record<string, string> = { eule: 'f', katze: 'f', einhorn: 'n' }
  const g = gender[animal ?? ''] ?? 'm'
  const end = g === 'm' ? 'er' : g === 'f' ? 'e' : 'es'
  const stem = colorName.endsWith('e') ? colorName.slice(0, -1) : colorName
  const adj = color === 'lila' ? colorName : stem + end
  return `${adj} ${animalName}`
}
