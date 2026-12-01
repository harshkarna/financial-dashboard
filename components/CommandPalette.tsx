'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Home,
  Wallet,
  TrendingUp,
  PiggyBank,
  CandlestickChart,
  GraduationCap,
  LineChart,
  CarFront,
  Moon,
  LogOut,
  Search,
  CornerDownLeft,
} from 'lucide-react'
import type { DashboardId } from './DashboardSelector'

interface Action {
  id: string
  label: string
  hint: string
  icon: typeof Home
  keywords: string
  run: () => void
}

export function CommandPalette({
  onNavigate,
  onToggleTheme,
  onSignOut,
}: {
  onNavigate: (id: DashboardId) => void
  onToggleTheme: () => void
  onSignOut: () => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const actions: Action[] = useMemo(
    () => [
      { id: 'home', label: 'Home', hint: 'Overview', icon: Home, keywords: 'overview dashboard start', run: () => onNavigate('home') },
      { id: 'networth', label: 'Net Worth', hint: 'Go to', icon: Wallet, keywords: 'assets liabilities wealth', run: () => onNavigate('networth') },
      { id: 'car', label: 'Car Loan', hint: 'Net Worth', icon: CarFront, keywords: 'xev emi prepay vehicle union bank', run: () => onNavigate('networth') },
      { id: 'earnings', label: 'Earnings', hint: 'Go to', icon: TrendingUp, keywords: 'salary income bonus', run: () => onNavigate('earnings') },
      { id: 'budget', label: 'Budget', hint: 'Go to', icon: PiggyBank, keywords: 'spending expenses savings', run: () => onNavigate('budget') },
      { id: 'investments', label: 'Investments', hint: 'Go to', icon: CandlestickChart, keywords: 'zerodha kite stocks holdings portfolio', run: () => onNavigate('investments') },
      { id: 'other-income', label: 'Other Income', hint: 'Go to', icon: GraduationCap, keywords: 'courses royalties side tax', run: () => onNavigate('other-income') },
      { id: 'forecast', label: 'Forecast', hint: 'Go to', icon: LineChart, keywords: 'projection future scenarios fi', run: () => onNavigate('forecast') },
      { id: 'theme', label: 'Toggle light / dark mode', hint: 'Action', icon: Moon, keywords: 'theme appearance dark light', run: onToggleTheme },
      { id: 'signout', label: 'Sign out', hint: 'Action', icon: LogOut, keywords: 'logout exit', run: onSignOut },
    ],
    [onNavigate, onToggleTheme, onSignOut],
  )

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return actions
    return actions.filter(a => `${a.label} ${a.keywords}`.toLowerCase().includes(q))
  }, [actions, query])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(o => !o)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('open-command-palette', onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('open-command-palette', onOpen)
    }
  }, [])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  useEffect(() => setActive(0), [query])

  const run = (a: Action | undefined) => {
    if (!a) return
    setOpen(false)
    a.run()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[14vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <motion.div
            role="dialog"
            aria-label="Quick jump"
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white/95 dark:bg-[#151a23]/95 shadow-2xl backdrop-blur-xl"
            initial={{ y: -12, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -8, scale: 0.98, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <div className="flex items-center gap-3 border-b nw-hairline px-4">
              <Search className="h-4 w-4 nw-text-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActive(i => Math.min(i + 1, results.length - 1))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive(i => Math.max(i - 1, 0))
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    run(results[active])
                  }
                }}
                placeholder="Jump to a page or action…"
                className="h-12 flex-1 bg-transparent text-sm nw-text-primary placeholder:text-slate-400 outline-none"
              />
              <kbd className="rounded-md border nw-hairline px-1.5 py-0.5 text-[10px] nw-text-muted">ESC</kbd>
            </div>
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {results.length === 0 && <li className="px-3 py-6 text-center text-sm nw-text-muted">No matches</li>}
              {results.map((a, i) => (
                <li key={a.id}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => run(a)}
                    className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${i === active ? 'nw-text-primary' : 'nw-text-secondary'}`}
                  >
                    {i === active && (
                      <motion.span layoutId="cmdk-active" className="absolute inset-0 rounded-xl bg-indigo-500/10" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
                    )}
                    <a.icon className="relative h-4 w-4" />
                    <span className="relative flex-1">{a.label}</span>
                    <span className="relative text-xs nw-text-muted">{a.hint}</span>
                    {i === active && <CornerDownLeft className="relative h-3.5 w-3.5 nw-text-muted" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
