import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { google } from 'googleapis'
import { authOptions } from '@/lib/auth'
import { CAR_LOAN_RANGE, CarLoanData, parseCarLoanSheet } from '@/lib/carLoan'

export const dynamic = 'force-dynamic'

const cache = new Map<string, { data: CarLoanData | null; timestamp: number }>()
const CACHE_DURATION = 300000 // 5 minutes

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.accessToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const cacheKey = session.user?.email ?? 'default'
    const cached = cache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return NextResponse.json({ available: !!cached.data, data: cached.data })
    }

    const auth = new google.auth.OAuth2()
    auth.setCredentials({ access_token: session.accessToken })
    const sheets = google.sheets({ version: 'v4', auth })
    const spreadsheetId = process.env.GOOGLE_SHEET_ID
    if (!spreadsheetId) {
      throw new Error('GOOGLE_SHEET_ID environment variable is not set')
    }

    let rows: any[][] = []
    try {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: CAR_LOAN_RANGE,
        valueRenderOption: 'UNFORMATTED_VALUE',
      })
      rows = response.data.values || []
    } catch (error: any) {
      // A missing "Car Loan" tab surfaces as a 400 "Unable to parse range".
      if ((error?.code ?? error?.response?.status) !== 400) throw error
    }

    const data = parseCarLoanSheet(rows)
    cache.set(cacheKey, { data, timestamp: Date.now() })
    return NextResponse.json({ available: !!data, data })
  } catch (error: any) {
    const status = error?.code ?? error?.response?.status
    if (status === 401 || status === 403) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('Error fetching car loan data:', error)
    return NextResponse.json({ error: 'Failed to fetch car loan data' }, { status: 500 })
  }
}
