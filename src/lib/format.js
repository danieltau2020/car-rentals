import { format, differenceInCalendarDays, parseISO } from 'date-fns'

export const money = (v, currency = 'USD') => {
  const n = Number(v || 0)
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n)
  } catch {
    return `${currency} ${n.toFixed(2)}`
  }
}

export const num = (v) => Number(v || 0)

export const fmtDate = (d) => (d ? format(typeof d === 'string' ? parseISO(d) : d, 'dd MMM yyyy') : '—')
export const fmtDateTime = (d) => (d ? format(typeof d === 'string' ? parseISO(d) : d, 'dd MMM yyyy, HH:mm') : '—')

/** value for <input type="datetime-local"> */
export const toLocalInput = (d) => {
  const date = d ? (typeof d === 'string' ? parseISO(d) : d) : new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const toISO = (localValue) => (localValue ? new Date(localValue).toISOString() : null)

/** hire days — minimum 1, part-day counts as a day */
export const hireDays = (start, end) => {
  if (!start || !end) return 1
  const s = new Date(start), e = new Date(end)
  const ms = e.getTime() - s.getTime()
  if (ms <= 0) return 1
  return Math.max(1, Math.ceil(ms / 86400000))
}

export const daysUntil = (d) => (d ? differenceInCalendarDays(new Date(d), new Date()) : null)

export const computeTotals = ({ days, daily_rate, discount = 0, extra_charges = 0, tax_rate = 0 }) => {
  const subtotal = num(days) * num(daily_rate)
  const taxable = Math.max(0, subtotal - num(discount) + num(extra_charges))
  const tax_amount = +(taxable * num(tax_rate) / 100).toFixed(2)
  const total_amount = +(taxable + tax_amount).toFixed(2)
  return { subtotal: +subtotal.toFixed(2), tax_amount, total_amount }
}

export const csvDownload = (filename, rows) => {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}