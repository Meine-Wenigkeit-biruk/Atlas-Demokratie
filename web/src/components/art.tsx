import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

/* ------------------------------------------------------------------------------------------
   Selbst gezeichnete Grafiken (SVG). Keine Bilddateien, keine externen Quellen.
   ------------------------------------------------------------------------------------------ */

function Cloud({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <motion.g
      initial={{ x: 0 }}
      animate={{ x: [0, 26, 0] }}
      transition={{ duration: 14 + delay * 2, repeat: Infinity, ease: 'easeInOut', delay }}
    >
      <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity="0.92">
        <ellipse cx="30" cy="22" rx="30" ry="14" />
        <ellipse cx="55" cy="14" rx="24" ry="14" />
        <ellipse cx="78" cy="23" rx="26" ry="12" />
      </g>
    </motion.g>
  )
}

function Star({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.42
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`
  }).join(' ')
  return <polygon points={pts} fill={fill} />
}

/** Das Sternenkranz-Symbol für die Europäische Union (stilisiert). */
export function EuStars({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Europa-Sterne">
      <circle cx="60" cy="60" r="58" fill="#2B4BA6" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (Math.PI / 6) * i
        return <Star key={i} cx={60 + 36 * Math.sin(a)} cy={60 - 36 * Math.cos(a)} r={8} fill="#FFC93C" />
      })}
    </svg>
  )
}

type SceneKind = 'europa' | 'deutschland' | 'hessen' | 'stadt' | 'schule'

const SKY: Record<SceneKind, [string, string]> = {
  europa: ['#8fd3f4', '#d8f3ff'],
  deutschland: ['#9bdcf7', '#fdf3d8'],
  hessen: ['#ffd9a8', '#fdf6e3'],
  stadt: ['#a9dcf5', '#fff3d6'],
  schule: ['#ffe0b2', '#fff8e6'],
}

function Hills({ colors }: { colors: [string, string, string] }) {
  return (
    <>
      <path d="M0 200 Q120 140 260 190 T520 180 T800 170 V260 H0Z" fill={colors[0]} />
      <path d="M0 225 Q160 175 320 220 T640 210 T800 215 V260 H0Z" fill={colors[1]} />
      <path d="M0 250 Q200 215 400 245 T800 240 V260 H0Z" fill={colors[2]} />
    </>
  )
}

function Tree({ x, y, s = 1, c = '#2e9e63' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="0" width="6" height="16" rx="2" fill="#8a5a3c" />
      <circle cx="0" cy="-6" r="14" fill={c} />
      <circle cx="-9" cy="2" r="9" fill={c} />
      <circle cx="9" cy="2" r="9" fill={c} />
    </g>
  )
}

function Kid({ x, y, c, hair = '#5b3a29' }: { x: number; y: number; c: string; hair?: string }) {
  return (
    <motion.g
      transform={`translate(${x} ${y})`}
      animate={{ y: [0, -5, 0] }}
      transition={{ duration: 1.4 + (x % 5) / 10, repeat: Infinity, ease: 'easeInOut' }}
    >
      <circle cx="0" cy="-26" r="8" fill="#ffd2b0" />
      <path d="M-8 -28 Q0 -40 8 -28 Q0 -32 -8 -28Z" fill={hair} />
      <rect x="-7" y="-18" width="14" height="18" rx="6" fill={c} />
      <rect x="-6" y="0" width="4" height="9" rx="2" fill="#2a3b5f" />
      <rect x="2" y="0" width="4" height="9" rx="2" fill="#2a3b5f" />
      <path d="M-7 -14 L-14 -22 M7 -14 L14 -22" stroke={c} strokeWidth="4" strokeLinecap="round" />
    </motion.g>
  )
}

function ForegroundEuropa() {
  return (
    <>
      <path d="M0 215 Q100 195 200 215 T400 212 T600 214 T800 210 V260 H0Z" fill="#3fa7d6" />
      <path d="M0 235 Q100 220 200 235 T400 232 T600 234 T800 230 V260 H0Z" fill="#2b86c5" />
      <path d="M120 150 Q170 110 240 130 Q300 135 330 175 Q290 205 210 200 Q140 196 120 150Z" fill="#7fd08a" />
      <path d="M420 120 Q480 80 560 105 Q620 120 640 170 Q590 200 500 190 Q430 175 420 120Z" fill="#ffb868" />
      <path d="M560 170 Q600 150 640 168 Q630 195 590 196Z" fill="#7fd08a" />
      <motion.g animate={{ x: [0, 20, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}>
        <path d="M60 222 h60 l-10 16 h-40z" fill="#ff7f3f" />
        <rect x="88" y="190" width="4" height="32" fill="#1b2a49" />
        <path d="M92 192 l26 16 h-26z" fill="#fff" />
      </motion.g>
    </>
  )
}

function ForegroundDeutschland() {
  return (
    <>
      <Hills colors={['#8fd694', '#5cbf72', '#3ea05a']} />
      {/* Fernsehturm */}
      <g transform="translate(610 40)">
        <rect x="-3" y="30" width="6" height="150" fill="#9aa7bd" />
        <circle cx="0" cy="62" r="17" fill="#c9d2e2" />
        <circle cx="0" cy="62" r="17" fill="none" stroke="#9aa7bd" strokeWidth="3" />
        <rect x="-1.5" y="-8" width="3" height="40" fill="#9aa7bd" />
      </g>
      {/* Burg */}
      <g transform="translate(160 118)">
        <rect x="0" y="40" width="90" height="48" fill="#f3e9d2" />
        <rect x="-8" y="18" width="30" height="70" fill="#efe0be" />
        <polygon points="-12,18 7,-14 26,18" fill="#d9602a" />
        <rect x="62" y="22" width="30" height="66" fill="#efe0be" />
        <polygon points="58,22 77,-8 96,22" fill="#d9602a" />
        <rect x="35" y="56" width="20" height="32" rx="10" fill="#8a5a3c" />
        <rect x="2" y="40" width="10" height="14" rx="5" fill="#8a5a3c" />
      </g>
      <Tree x={90} y={210} c="#2e8f52" />
      <Tree x={330} y={215} s={1.2} />
      <Tree x={420} y={205} s={0.9} c="#34a86a" />
      {/* Fahne */}
      <g transform="translate(480 150)">
        <rect x="0" y="0" width="4" height="70" fill="#1b2a49" />
        <rect x="4" y="2" width="40" height="8" fill="#111" />
        <rect x="4" y="10" width="40" height="8" fill="#dd0000" />
        <rect x="4" y="18" width="40" height="8" fill="#ffce00" />
      </g>
    </>
  )
}

function ForegroundHessen() {
  return (
    <>
      {/* Hochhäuser (Frankfurt) */}
      <g>
        <rect x="470" y="70" width="42" height="150" fill="#6f87b5" />
        <rect x="520" y="40" width="36" height="180" fill="#566fa3" />
        <rect x="564" y="85" width="46" height="135" fill="#7c93bf" />
        <rect x="618" y="110" width="40" height="110" fill="#6f87b5" />
        {Array.from({ length: 6 }, (_, r) =>
          Array.from({ length: 3 }, (_, c) => (
            <rect key={`${r}${c}`} x={526 + c * 10} y={52 + r * 22} width="6" height="10" fill="#ffe9a6" opacity="0.9" />
          )),
        )}
      </g>
      <path d="M0 225 Q130 200 260 225 T520 222 T800 224 V260 H0Z" fill="#6cc3b8" />
      <path d="M0 240 Q130 225 260 240 T520 238 T800 240 V260 H0Z" fill="#3fa7a0" />
      {/* Fachwerkhaus */}
      <g transform="translate(150 95)">
        <rect x="0" y="40" width="170" height="90" fill="#fdf1d9" stroke="#6a4430" strokeWidth="5" />
        <polygon points="-14,42 85,-20 184,42" fill="#d9602a" />
        <g stroke="#6a4430" strokeWidth="5" strokeLinecap="round">
          <line x1="57" y1="40" x2="57" y2="130" />
          <line x1="113" y1="40" x2="113" y2="130" />
          <line x1="0" y1="85" x2="170" y2="85" />
          <line x1="0" y1="130" x2="57" y2="85" />
          <line x1="170" y1="130" x2="113" y2="85" />
        </g>
        <rect x="18" y="52" width="22" height="26" rx="3" fill="#8fd3f4" stroke="#6a4430" strokeWidth="3" />
        <rect x="130" y="52" width="22" height="26" rx="3" fill="#8fd3f4" stroke="#6a4430" strokeWidth="3" />
        <rect x="72" y="92" width="26" height="38" rx="13" fill="#8a5a3c" />
      </g>
      <Tree x={90} y={200} c="#4aa862" />
      <Tree x={380} y={205} s={1.1} c="#3d9a55" />
    </>
  )
}

function ForegroundStadt() {
  return (
    <>
      <rect x="0" y="222" width="800" height="38" fill="#7d8aa5" />
      <rect x="0" y="236" width="800" height="5" fill="#fff" opacity="0.7" />
      {/* Rathaus */}
      <g transform="translate(300 40)">
        <rect x="0" y="80" width="200" height="102" fill="#f6e7c8" />
        <rect x="70" y="20" width="60" height="162" fill="#f1dcb2" />
        <polygon points="62,22 100,-30 138,22" fill="#d9602a" />
        <circle cx="100" cy="52" r="16" fill="#fff" stroke="#1b2a49" strokeWidth="3" />
        <path d="M100 52 V42 M100 52 L108 56" stroke="#1b2a49" strokeWidth="3" strokeLinecap="round" />
        {[14, 46, 130, 162].map((x) => (
          <g key={x}>
            <rect x={x} y="100" width="24" height="34" rx="4" fill="#8fd3f4" stroke="#6a4430" strokeWidth="3" />
          </g>
        ))}
        <rect x="82" y="124" width="36" height="58" rx="18" fill="#8a5a3c" />
        {[8, 34, 160, 186].map((x) => (
          <rect key={x} x={x} y="140" width="6" height="42" fill="#fff8e6" />
        ))}
        <rect x="98" y="-40" width="3" height="20" fill="#1b2a49" />
        <polygon points="101,-40 122,-33 101,-26" fill="#1fb5a5" />
      </g>
      {/* Häuser */}
      {[
        [40, 120, '#ffb38a'],
        [130, 140, '#b7c7f5'],
        [560, 125, '#ffe08a'],
        [660, 150, '#8edcd3'],
      ].map(([x, y, c], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <rect x="0" y="0" width="80" height={222 - Number(y)} fill={String(c)} />
          <polygon points="-6,0 40,-26 86,0" fill="#c9553d" />
          <rect x="14" y="18" width="18" height="22" rx="3" fill="#fff8e6" />
          <rect x="48" y="18" width="18" height="22" rx="3" fill="#fff8e6" />
        </g>
      ))}
      <Tree x={250} y={205} c="#3d9a55" />
      <Tree x={540} y={206} s={0.9} c="#34a86a" />
      <motion.g animate={{ x: [-120, 900] }} transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}>
        <g transform="translate(0 196)">
          <rect x="0" y="0" width="86" height="30" rx="9" fill="#ffc93c" />
          <rect x="8" y="6" width="16" height="12" rx="2" fill="#d8f3ff" />
          <rect x="30" y="6" width="16" height="12" rx="2" fill="#d8f3ff" />
          <rect x="52" y="6" width="16" height="12" rx="2" fill="#d8f3ff" />
          <circle cx="20" cy="31" r="7" fill="#1b2a49" />
          <circle cx="66" cy="31" r="7" fill="#1b2a49" />
        </g>
      </motion.g>
    </>
  )
}

function ForegroundSchule() {
  return (
    <>
      <rect x="0" y="222" width="800" height="38" fill="#9fd68a" />
      {/* Schulhaus */}
      <g transform="translate(240 66)">
        <rect x="0" y="40" width="320" height="116" fill="#ffb38a" />
        <rect x="120" y="0" width="80" height="156" fill="#ff9d6b" />
        <polygon points="112,2 160,-36 208,2" fill="#c9553d" />
        <circle cx="160" cy="34" r="14" fill="#fff" stroke="#1b2a49" strokeWidth="3" />
        <path d="M160 34 V26 M160 34 L166 38" stroke="#1b2a49" strokeWidth="3" strokeLinecap="round" />
        {[16, 56, 96, 224, 264].map((x) => (
          <g key={x}>
            <rect x={x} y="62" width="30" height="34" rx="4" fill="#d8f3ff" stroke="#6a4430" strokeWidth="3" />
            <rect x={x} y="108" width="30" height="34" rx="4" fill="#d8f3ff" stroke="#6a4430" strokeWidth="3" />
          </g>
        ))}
        <rect x="142" y="104" width="36" height="52" rx="18" fill="#8a5a3c" />
        <rect x="159" y="-60" width="3" height="26" fill="#1b2a49" />
        <polygon points="162,-60 186,-52 162,-44" fill="#ff7f3f" />
      </g>
      <Tree x={130} y={204} s={1.3} />
      <Tree x={690} y={205} s={1.2} c="#34a86a" />
      <Kid x={190} y={216} c="#1fb5a5" />
      <Kid x={218} y={218} c="#ffc93c" hair="#2a1b12" />
      <Kid x={590} y={217} c="#ff7f3f" hair="#c9553d" />
      <Kid x={620} y={216} c="#8b5cf6" />
      {/* Fahrradständer */}
      <g transform="translate(70 214)" stroke="#1b2a49" strokeWidth="3" fill="none" strokeLinecap="round">
        <circle cx="0" cy="0" r="9" />
        <circle cx="26" cy="0" r="9" />
        <path d="M0 0 L12 -14 L26 0 M12 -14 H4" />
      </g>
    </>
  )
}

export function Scene({
  kind,
  height = 200,
  className = '',
  children,
}: {
  kind: SceneKind
  height?: number | string
  className?: string
  children?: ReactNode
}) {
  const [top, bottom] = SKY[kind]
  const id = `sky-${kind}`
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ height }}>
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={`Bild: ${kind}`}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={top} />
            <stop offset="1" stopColor={bottom} />
          </linearGradient>
        </defs>
        <rect width="800" height="260" fill={`url(#${id})`} />
        <motion.circle
          cx="690"
          cy="58"
          r="30"
          fill="#ffd45e"
          animate={{ scale: [1, 1.07, 1] }}
          transition={{ duration: 4, repeat: Infinity }}
        />
        <Cloud x={80} y={30} />
        <Cloud x={420} y={14} s={0.8} delay={1.5} />
        <Cloud x={590} y={80} s={0.6} delay={3} />
        {kind === 'europa' && <ForegroundEuropa />}
        {kind === 'deutschland' && <ForegroundDeutschland />}
        {kind === 'hessen' && <ForegroundHessen />}
        {kind === 'stadt' && <ForegroundStadt />}
        {kind === 'schule' && <ForegroundSchule />}
      </svg>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------------------------------
   Maskottchen: Eule "Atlas"
   ------------------------------------------------------------------------------------------ */

export function Mascot({
  size = 120,
  mood = 'happy',
  className = '',
}: {
  size?: number
  mood?: 'happy' | 'think' | 'cheer'
  className?: string
}) {
  return (
    <motion.svg
      width={size}
      height={(size * 140) / 120}
      viewBox="0 0 120 140"
      className={className}
      animate={mood === 'cheer' ? { rotate: [-4, 4, -4], y: [0, -6, 0] } : { y: [0, -4, 0] }}
      transition={{ duration: mood === 'cheer' ? 0.9 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
      role="img"
      aria-label="Eule Atlas"
    >
      <ellipse cx="60" cy="132" rx="30" ry="5" fill="rgba(27,42,73,.15)" />
      <path d="M22 30 L38 44 L18 52Z M98 30 L82 44 L102 52Z" fill="#d9602a" />
      <ellipse cx="60" cy="76" rx="42" ry="52" fill="#ff7f3f" />
      <ellipse cx="60" cy="92" rx="27" ry="34" fill="#fbf6ec" />
      {[78, 92, 106].map((y) => (
        <path key={y} d={`M46 ${y} q7 6 14 0 q7 6 14 0`} fill="none" stroke="#f1dcb2" strokeWidth="3" strokeLinecap="round" />
      ))}
      <circle cx="42" cy="56" r="17" fill="#fff" stroke="#1b2a49" strokeWidth="3" />
      <circle cx="78" cy="56" r="17" fill="#fff" stroke="#1b2a49" strokeWidth="3" />
      <circle cx={mood === 'think' ? 46 : 43} cy={mood === 'think' ? 51 : 57} r="7" fill="#1b2a49" />
      <circle cx={mood === 'think' ? 82 : 79} cy={mood === 'think' ? 51 : 57} r="7" fill="#1b2a49" />
      <circle cx="40" cy="54" r="2.4" fill="#fff" />
      <circle cx="76" cy="54" r="2.4" fill="#fff" />
      <path d="M52 66 L68 66 L60 80Z" fill="#ffc93c" stroke="#d9a11a" strokeWidth="2" strokeLinejoin="round" />
      {mood === 'cheer' ? (
        <>
          <path d="M18 80 Q4 56 12 44 Q26 52 28 82Z" fill="#d9602a" />
          <path d="M102 80 Q116 56 108 44 Q94 52 92 82Z" fill="#d9602a" />
        </>
      ) : (
        <>
          <path d="M20 84 Q10 100 20 114 Q32 104 30 84Z" fill="#d9602a" />
          <path d="M100 84 Q110 100 100 114 Q88 104 90 84Z" fill="#d9602a" />
        </>
      )}
      <path d="M48 128 l-4 8 M56 128 l-1 8 M72 128 l4 8 M64 128 l1 8" stroke="#ffc93c" strokeWidth="4" strokeLinecap="round" />
      <path d="M36 30 Q60 14 84 30" fill="none" stroke="#1b2a49" strokeWidth="3" strokeLinecap="round" opacity={mood === 'think' ? 1 : 0} />
      {/* Doktorhut */}
      <g>
        <polygon points="60,6 100,22 60,36 20,22" fill="#1b2a49" />
        <rect x="46" y="28" width="28" height="9" rx="3" fill="#2a3c63" />
        <path d="M96 24 V40" stroke="#ffc93c" strokeWidth="3" strokeLinecap="round" />
        <circle cx="96" cy="42" r="3.5" fill="#ffc93c" />
      </g>
    </motion.svg>
  )
}

/* ------------------------------------------------------------------------------------------
   Flaggen (stilisiert) für Level 1
   ------------------------------------------------------------------------------------------ */

type Stripes = { type: 'h' | 'v'; colors: string[]; weights?: number[] }
const STRIPES: Record<string, Stripes> = {
  DE: { type: 'h', colors: ['#111111', '#dd0000', '#ffce00'] },
  NL: { type: 'h', colors: ['#ae1c28', '#ffffff', '#21468b'] },
  BE: { type: 'v', colors: ['#111111', '#fae042', '#ed2939'] },
  FR: { type: 'v', colors: ['#0055a4', '#ffffff', '#ef4135'] },
  LU: { type: 'h', colors: ['#ed2939', '#ffffff', '#00a1de'] },
  AT: { type: 'h', colors: ['#ed2939', '#ffffff', '#ed2939'] },
  PL: { type: 'h', colors: ['#ffffff', '#dc143c'] },
  IT: { type: 'v', colors: ['#009246', '#ffffff', '#ce2b37'] },
  HU: { type: 'h', colors: ['#ce2939', '#ffffff', '#477050'] },
  ES: { type: 'h', colors: ['#aa151b', '#f1bf00', '#aa151b'], weights: [1, 2, 1] },
}

export function Flag({ code, className = '' }: { code: string; className?: string }) {
  const W = 30
  const H = 20
  const stripes = STRIPES[code]
  let body: ReactNode
  if (stripes) {
    const total = (stripes.weights ?? stripes.colors.map(() => 1)).reduce((a, b) => a + b, 0)
    let offset = 0
    body = stripes.colors.map((c, i) => {
      const w = (stripes.weights?.[i] ?? 1) / total
      const el =
        stripes.type === 'h' ? (
          <rect key={i} x="0" y={offset * H} width={W} height={w * H + 0.2} fill={c} />
        ) : (
          <rect key={i} x={offset * W} y="0" width={w * W + 0.2} height={H} fill={c} />
        )
      offset += w
      return el
    })
  } else if (code === 'DK') {
    body = (
      <>
        <rect width={W} height={H} fill="#c8102e" />
        <rect x="9" width="3.5" height={H} fill="#fff" />
        <rect y="8.2" width={W} height="3.6" fill="#fff" />
      </>
    )
  } else if (code === 'CH') {
    body = (
      <>
        <rect width={W} height={H} fill="#d52b1e" />
        <rect x="13" y="4.5" width="4" height="11" fill="#fff" />
        <rect x="9.5" y="8" width="11" height="4" fill="#fff" />
      </>
    )
  } else if (code === 'CZ') {
    body = (
      <>
        <rect width={W} height="10" fill="#fff" />
        <rect y="10" width={W} height="10" fill="#d7141a" />
        <polygon points="0,0 15,10 0,20" fill="#11457e" />
      </>
    )
  } else if (code === 'SE') {
    body = (
      <>
        <rect width={W} height={H} fill="#006aa7" />
        <rect x="9" width="4" height={H} fill="#fecc00" />
        <rect y="8" width={W} height="4" fill="#fecc00" />
      </>
    )
  } else if (code === 'NO') {
    body = (
      <>
        <rect width={W} height={H} fill="#ba0c2f" />
        <rect x="8" width="6" height={H} fill="#fff" />
        <rect y="7" width={W} height="6" fill="#fff" />
        <rect x="9.5" width="3" height={H} fill="#00205b" />
        <rect y="8.5" width={W} height="3" fill="#00205b" />
      </>
    )
  } else if (code === 'UK') {
    body = (
      <>
        <rect width={W} height={H} fill="#012169" />
        <path d="M0 0 L30 20 M30 0 L0 20" stroke="#fff" strokeWidth="4" />
        <path d="M0 0 L30 20 M30 0 L0 20" stroke="#c8102e" strokeWidth="1.6" />
        <rect x="12" width="6" height={H} fill="#fff" />
        <rect y="7" width={W} height="6" fill="#fff" />
        <rect x="13" width="4" height={H} fill="#c8102e" />
        <rect y="8" width={W} height="4" fill="#c8102e" />
      </>
    )
  } else {
    body = <rect width={W} height={H} fill="#cbd5e1" />
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label="Flagge">
      <clipPath id={`fc-${code}`}>
        <rect width={W} height={H} rx="2.2" />
      </clipPath>
      <g clipPath={`url(#fc-${code})`}>{body}</g>
      <rect width={W} height={H} rx="2.2" fill="none" stroke="rgba(27,42,73,.35)" strokeWidth="0.6" />
    </svg>
  )
}

/* ------------------------------------------------------------------------------------------
   Symbole für die Ebenen "Wer entscheidet?"
   ------------------------------------------------------------------------------------------ */

export const GOV_META: Record<string, { label: string; emoji: string; color: string; sub: string }> = {
  eu: { label: 'Europäische Union', emoji: '⭐', color: '#8FA8F0', sub: 'Brüssel' },
  bund: { label: 'Bund', emoji: '🏛️', color: '#FFC93C', sub: 'Berlin' },
  land: { label: 'Bundesland', emoji: '🏰', color: '#8EDCD3', sub: 'Landtag' },
  kommune: { label: 'Stadt / Gemeinde', emoji: '🏘️', color: '#FFB38A', sub: 'Rathaus' },
  schule: { label: 'Schule', emoji: '🏫', color: '#C7A6F5', sub: 'Schulleitung' },
}
