'use client'

import { ReactNode, useRef } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'

/**
 * Pointer-driven 3D tilt with a moving specular highlight. Children can use
 * `style={{ transform: 'translateZ(..)' }}` to sit at different depths.
 */
export function TiltStage({
  children,
  className = '',
  maxTilt = 10,
  glare = true,
}: {
  children: ReactNode
  className?: string
  maxTilt?: number
  glare?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const spring = { stiffness: 160, damping: 18, mass: 0.6 }
  const rotateY = useSpring(useTransform(px, [0, 1], [-maxTilt, maxTilt]), spring)
  const rotateX = useSpring(useTransform(py, [0, 1], [maxTilt * 0.6, -maxTilt * 0.6]), spring)
  const glareX = useTransform(px, [0, 1], ['10%', '90%'])
  const glareY = useTransform(py, [0, 1], ['0%', '100%'])
  const glareBackground = useMotionTemplate`radial-gradient(420px circle at ${glareX} ${glareY}, rgba(255,255,255,0.16), transparent 60%)`

  const onMove = (e: React.PointerEvent) => {
    if (reduce || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    px.set((e.clientX - rect.left) / rect.width)
    py.set((e.clientY - rect.top) / rect.height)
  }
  const reset = () => {
    px.set(0.5)
    py.set(0.5)
  }

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={reset} className={className} style={{ perspective: 1100 }}>
      <motion.div
        className="relative h-full w-full"
        style={{ rotateX: reduce ? 0 : rotateX, rotateY: reduce ? 0 : rotateY, transformStyle: 'preserve-3d' }}
      >
        {children}
        {!reduce && glare && (
          <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glareBackground }} />
        )}
      </motion.div>
    </div>
  )
}
