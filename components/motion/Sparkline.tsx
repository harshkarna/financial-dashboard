'use client'

import { useId, useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

/** Self-drawing SVG sparkline with a soft gradient fill and a pulsing end dot. */
export function Sparkline({
  values,
  color = '#6366f1',
  height = 96,
  className = '',
}: {
  values: number[]
  color?: string
  height?: number
  className?: string
}) {
  const reduce = useReducedMotion()
  const id = useId().replace(/:/g, '')
  const width = 600

  const { line, area, end } = useMemo(() => {
    if (values.length < 2) return { line: '', area: '', end: null as null | { x: number; y: number } }
    const min = Math.min(...values)
    const max = Math.max(...values)
    const span = max - min || 1
    const pad = 8
    const pts = values.map((v, i) => ({
      x: (i / (values.length - 1)) * width,
      y: pad + (1 - (v - min) / span) * (height - pad * 2),
    }))
    // Catmull-Rom -> cubic Bezier for a smooth curve.
    let d = `M ${pts[0].x} ${pts[0].y}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[i + 2] ?? p2
      const c1x = p1.x + (p2.x - p0.x) / 6
      const c1y = p1.y + (p2.y - p0.y) / 6
      const c2x = p2.x - (p3.x - p1.x) / 6
      const c2y = p2.y - (p3.y - p1.y) / 6
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`
    }
    return { line: d, area: `${d} L ${width} ${height} L 0 ${height} Z`, end: pts[pts.length - 1] }
  }, [values, height])

  if (!line) return null

  return (
    <div className={`relative w-full ${className}`} style={{ height }} aria-hidden>
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <motion.path
        d={area}
        fill={`url(#spark-${id})`}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.9 }}
      />
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
      />
    </svg>
      {end && (
        <motion.span
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${(end.x / width) * 100}%`, top: end.y }}
          initial={reduce ? false : { opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.5, type: 'spring', stiffness: 300, damping: 18 }}
        >
          {!reduce && <span className="absolute inset-0 rounded-full animate-ping" style={{ background: color, opacity: 0.35 }} />}
          <span className="relative block h-2.5 w-2.5 rounded-full ring-4 ring-white/70 dark:ring-[#151a23]" style={{ background: color }} />
        </motion.span>
      )}
    </div>
  )
}
