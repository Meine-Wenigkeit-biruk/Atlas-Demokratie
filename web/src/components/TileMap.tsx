import { motion } from 'framer-motion'
import type { Tile } from '../lib/types'
import { Flag } from './art'

const PALETTE = [
  ['#FFB38A', '#E98A5B'],
  ['#8EDCD3', '#4FB8AD'],
  ['#FFE08A', '#EBBF45'],
  ['#B7C7F5', '#8AA0E0'],
  ['#F7B6D2', '#E88BB4'],
  ['#B9E6A0', '#8CCB6C'],
  ['#E3C9F5', '#C49BE6'],
]

interface Props {
  tiles: Tile[]
  solved: Set<number>
  onPick?: (id: number) => void
  disabled?: boolean
  /** Kacheln, die als richtige Lösung aufleuchten */
  reveal?: number[]
  /** Kachel, die zuletzt falsch angetippt wurde (wackelt sanft) */
  wrong?: number | null
  /** Level 1: Flaggen statt Emoji */
  flags?: boolean
  /** Alle Namen zeigen (z. B. auf dem Beamer oder im Pass) */
  showAllNames?: boolean
  maxWidth?: number
}

/** Kachelkarte (Cartogram): jedes Gebiet ist eine Kachel im Raster. Gelöste leuchten, ungelöste sind gedimmt. */
export function TileMap({
  tiles,
  solved,
  onPick,
  disabled,
  reveal = [],
  wrong = null,
  flags = false,
  showAllNames = false,
  maxWidth = 640,
}: Props) {
  const cols = Math.max(...tiles.map((t) => t.x)) + 1
  const rows = Math.max(...tiles.map((t) => t.y)) + 1
  return (
    <div className="sea mx-auto rounded-[2rem] p-3 shadow-card sm:p-5" style={{ maxWidth }}>
      <div
        className="grid gap-2 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, auto)` }}
      >
        {tiles.map((t, i) => {
          const isSolved = solved.has(t.id)
          const isReveal = reveal.includes(t.id)
          const isWrong = wrong === t.id
          const [light, dark] = PALETTE[i % PALETTE.length]
          const lit = isSolved || isReveal
          return (
            <motion.button
              key={t.id}
              type="button"
              disabled={disabled || !onPick}
              onClick={() => onPick?.(t.id)}
              style={{
                gridColumn: t.x + 1,
                gridRow: t.y + 1,
                background: `linear-gradient(160deg, ${light}, ${dark})`,
                filter: lit || showAllNames ? 'none' : 'saturate(0.55) brightness(0.96)',
                opacity: lit || showAllNames ? 1 : 0.72,
              }}
              className={`tile-3d relative flex aspect-square min-h-[56px] flex-col items-center justify-center overflow-hidden rounded-2xl p-1 text-navy ${
                lit ? 'glow z-10' : ''
              } ${onPick && !disabled ? 'cursor-pointer' : 'cursor-default'}`}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={
                isWrong
                  ? { x: [0, -7, 7, -5, 5, 0], scale: 1, opacity: 1 }
                  : isReveal
                    ? { scale: [1, 1.14, 1], opacity: 1 }
                    : { scale: 1, opacity: lit || showAllNames ? 1 : 0.72 }
              }
              transition={isReveal || isWrong ? { duration: 0.7 } : { delay: i * 0.025, type: 'spring', stiffness: 260, damping: 20 }}
              whileHover={onPick && !disabled ? { scale: 1.06 } : undefined}
              whileTap={onPick && !disabled ? { scale: 0.94 } : undefined}
              aria-label={`${t.name}${isSolved ? ' (gefunden)' : ''}`}
            >
              {flags ? (
                <Flag code={t.code} className="w-[62%] drop-shadow" />
              ) : (
                <span className="text-[clamp(22px,5.5vw,38px)] leading-none drop-shadow-sm">{t.emoji}</span>
              )}
              {(lit || showAllNames) && (
                <span className="mt-0.5 max-w-full break-words text-center font-display text-[clamp(9px,2.3vw,13px)] font-semibold leading-tight">
                  {t.name}
                </span>
              )}
              {isSolved && (
                <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-navy text-[11px] text-sun">
                  ✓
                </span>
              )}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
