'use client'

import { motion, useReducedMotion } from 'framer-motion'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * Odometer-style number: each digit rolls on a vertical reel to its value.
 * Non-digit characters (₹ , . - •) render as-is.
 */
export function NumberRoll({ value, className = '', delay = 0 }: { value: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  if (reduce) return <span className={`tabnums ${className}`}>{value}</span>

  const chars = value.split('')
  return (
    <span className={`tabnums inline-flex items-baseline leading-none ${className}`} aria-label={value}>
      {chars.map((ch, i) => {
        const digit = DIGITS.indexOf(ch)
        if (digit === -1) {
          return (
            <span key={`${i}-${ch}`} aria-hidden>
              {ch}
            </span>
          )
        }
        return (
          <span key={i} aria-hidden className="relative inline-block h-[1em] overflow-hidden" style={{ width: '0.62em' }}>
            <motion.span
              className="absolute left-0 top-0 flex flex-col"
              initial={{ y: '0em' }}
              animate={{ y: `${-digit}em` }}
              transition={{ type: 'spring', stiffness: 70, damping: 16, mass: 0.9, delay: delay + (chars.length - i) * 0.035 }}
            >
              {DIGITS.map(d => (
                <span key={d} className="block h-[1em] leading-none text-center">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}
