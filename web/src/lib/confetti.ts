import confetti from 'canvas-confetti'

const COLORS = ['#FF7F3F', '#1FB5A5', '#FFC93C', '#1B2A49', '#FBF6EC']
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function burst(x = 0.5, y = 0.6) {
  if (reduced()) return
  void confetti({ particleCount: 70, spread: 70, startVelocity: 38, origin: { x, y }, colors: COLORS, ticks: 160 })
}

export function bigBurst() {
  if (reduced()) return
  const end = Date.now() + 1100
  const frame = () => {
    void confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.8 }, colors: COLORS })
    void confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.8 }, colors: COLORS })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  frame()
}
