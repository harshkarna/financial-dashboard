'use client'

import { useEffect, useState } from 'react'
import type { CarLoanData } from '@/lib/carLoan'

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: CarLoanData }

export function useCarLoan(): State {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetch('/api/car-loan')
      .then(async res => {
        if (!res.ok) throw new Error(res.status === 401 ? 'Session expired' : 'Could not load car loan')
        return res.json() as Promise<{ available: boolean; data: CarLoanData | null }>
      })
      .then(json => {
        if (cancelled) return
        setState(json.available && json.data ? { status: 'ready', data: json.data } : { status: 'missing' })
      })
      .catch(err => !cancelled && setState({ status: 'error', message: err.message }))
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
