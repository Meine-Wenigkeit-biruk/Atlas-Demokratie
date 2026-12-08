export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

interface Options {
  method?: string
  body?: unknown
  token?: string | null
  pin?: string | null
}

/** Alle Anfragen gehen an dieselbe Herkunft (/api) - keine externen Server. */
export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.token) headers['X-Session-Token'] = opts.token
  if (opts.pin) headers['X-Teacher-Pin'] = opts.pin
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Keine Verbindung zum Schul-Server. Ist das WLAN an?')
  }
  if (!res.ok) {
    let message = 'Ups, da ist etwas schiefgelaufen.'
    try {
      const data = (await res.json()) as { detail?: unknown }
      if (typeof data.detail === 'string') message = data.detail
      else if (Array.isArray(data.detail)) message = 'Bitte prüft eure Eingabe.'
    } catch {
      /* keine JSON-Antwort */
    }
    throw new ApiError(res.status, message)
  }
  return (await res.json()) as T
}
