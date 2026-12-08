// Sanfte Töne über WebAudio - keine Dateien, nie ein harter Fehlerton.
let ctx: AudioContext | null = null
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('atlas.muted') === '1'

export const isMuted = () => muted

export function setMuted(value: boolean) {
  muted = value
  localStorage.setItem('atlas.muted', value ? '1' : '0')
}

function tone(freq: number, start: number, duration: number, volume: number, type: OscillatorType = 'sine') {
  if (muted) return
  try {
    ctx ??= new AudioContext()
    const t0 = ctx.currentTime + start
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + duration + 0.05)
  } catch {
    /* Audio nicht verfügbar - egal */
  }
}

export const sfx = {
  correct() {
    ;[523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.09, 0.35, 0.12, 'triangle'))
  },
  wrong() {
    // weich und tief, kein Buzzer
    tone(330, 0, 0.3, 0.06)
    tone(262, 0.16, 0.4, 0.05)
  },
  levelUp() {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.12, 0.5, 0.12, 'triangle'))
  },
  pop() {
    tone(660, 0, 0.12, 0.07)
  },
}
