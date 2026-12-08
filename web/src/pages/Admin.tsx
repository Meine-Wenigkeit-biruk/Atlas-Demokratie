import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorNote, Page, Spinner } from '../components/ui'
import { api } from '../lib/api'
import type { AdminDump } from '../lib/types'

const NOTES: Record<string, string> = {
  ballot: 'Geheime Wahl: keine Spalte verweist auf ein Team. voter_hash = HMAC(Abstimmung + Gerät) verhindert nur doppelte Stimmen.',
  competence: 'Wer entscheidet was? reviewed_at leer = noch nicht von einer Lehrkraft gegengelesen.',
  classroom: 'Die PIN der Lehrkraft wird nur als Hash gespeichert.',
  team: 'Nur Tiername und Farbe, keine echten Namen.',
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return '∅'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/** Admin-Ansicht (nur lokales Netz): Beweis, dass alle Daten in Postgres auf diesem Rechner liegen. */
export default function Admin() {
  const [dump, setDump] = useState<AdminDump | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState('ballot')

  useEffect(() => {
    api<AdminDump>('/admin/db').then(setDump).catch((e: Error) => setError(e.message))
  }, [])

  if (error) return <ErrorNote message={error} />
  if (!dump) return <Spinner />
  const table = dump.tables.find((t) => t.name === active) ?? dump.tables[0]
  return (
    <>
      <header className="bg-navy text-cream">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/" className="grid h-12 w-12 place-items-center rounded-full bg-white/15 text-2xl" aria-label="Startseite">
            ←
          </Link>
          <h1 className="font-display text-2xl">🗄️ Admin · Datenbank „{dump.database}“</h1>
          <span className="chip ml-auto !bg-teal">lokal · keine Cloud</span>
        </div>
      </header>
      <Page wide>
        <p className="card mb-4 p-4 font-semibold">
          Alle Daten dieser App liegen in dieser Postgres-Datenbank auf dem Rechner der Schule. <span className="text-navy/70">({dump.server.split(' on ')[0]})</span>
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          {dump.tables.map((t) => (
            <button key={t.name} className={`chip !min-h-[44px] !text-base ${t.name === table.name ? '!bg-sun ring-2 ring-navy' : ''}`} onClick={() => setActive(t.name)}>
              {t.name} <span className="rounded-full bg-white px-2">{t.count}</span>
            </button>
          ))}
        </div>
        <h2 className="mb-1 text-2xl">{table.name}</h2>
        {NOTES[table.name] && <p className="mb-2 rounded-2xl bg-sun/40 p-3 font-bold">{NOTES[table.name]}</p>}
        <div className="card overflow-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-navy text-cream">
              <tr>
                {table.columns.map((c) => (
                  <th key={c} className="whitespace-nowrap px-3 py-2 font-display font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-t border-navy/10 odd:bg-cream/60">
                  {r.map((v, j) => (
                    <td key={j} className="max-w-[320px] truncate px-3 py-1.5 font-mono text-xs" title={cell(v)}>
                      {cell(v)}
                    </td>
                  ))}
                </tr>
              ))}
              {table.rows.length === 0 && (
                <tr>
                  <td className="p-4 font-semibold" colSpan={table.columns.length}>
                    Noch keine Einträge.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-navy/70">Zeigt bis zu 100 Zeilen. Gesamt: {table.count}.</p>
      </Page>
    </>
  )
}
