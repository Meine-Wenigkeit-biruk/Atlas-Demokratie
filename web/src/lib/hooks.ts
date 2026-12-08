import { useCallback, useEffect, useRef, useState } from 'react'
import type { Snapshot } from './types'

/** Ruft einen Loader sofort und dann regelmäßig auf (einfaches Polling für Tablets). */
export function usePoll<T>(load: () => Promise<T>, ms: number, enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loadRef = useRef(load)
  loadRef.current = load

  const reload = useCallback(async () => {
    try {
      setData(await loadRef.current())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fehler')
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    void reload()
    const id = window.setInterval(() => void reload(), ms)
    return () => window.clearInterval(id)
  }, [reload, ms, enabled])

  return { data, error, reload, setData }
}

/** Live-Daten für den Beamer per Server-Sent Events. */
export function useSnapshotStream(code: string) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [connected, setConnected] = useState(false)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    const source = new EventSource(`/api/classrooms/${encodeURIComponent(code)}/stream`)
    source.onopen = () => setConnected(true)
    source.onerror = () => {
      setConnected(false)
      // Klassencode unbekannt? Dann liefert der Server 404 und EventSource schließt sich.
      if (source.readyState === EventSource.CLOSED) setMissing(true)
    }
    source.addEventListener('snapshot', (ev) => {
      setConnected(true)
      setMissing(false)
      setSnapshot(JSON.parse((ev as MessageEvent<string>).data) as Snapshot)
    })
    return () => source.close()
  }, [code])

  return { snapshot, connected, missing }
}
