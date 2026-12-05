import { useState } from 'react'
import { Download, TrendingUp, Car, Wallet, Percent } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useSettings } from '../context/SettingsContext'
import { num, csvDownload } from '../lib/format'
import { PageHeader, Card, CardHeader, StatCard, Table, Spinner, Button, Input, Badge, ErrorNote, EmptyState } from '../components/ui'

export default function Reports() {
  const { money } = useSettings()
  const first = new Date(); first.setDate(1); first.setMonth(first.getMonth() - 5)
  const [from, setFrom] = useState(first.toISOString().slice(0, 10))
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10))

  const { data, loading, error } = useQuery(async () => {
    const start = new Date(from).toISOString()
    const end = new Date(`${to}T23:59:59`).toISOString()
    const [pays, rentals, cars] = await Promise.all([
      supabase.from('payments').select('amount,paid_at,rental:rentals(id,car_id,total_amount,car:cars(make,model,plate_number))').gte('paid_at', start).lte('paid_at', end),
      supabase.from('rentals').select('id,car_id,days,total_amount,status,start_at').neq('status', 'cancelled').gte('start_at', start).lte('start_at', end),
      supabase.from('cars').select('id,make,model,plate_number,status,daily_rate'),
    ])
    for (const r of [pays, rentals, cars]) if (r.error) throw new Error(r.error.message)

    const rows = cars.data.map((c) => {
      const cr = rentals.data.filter((r) => r.car_id === c.id)
      const revenue = pays.data.filter((p) => p.rental?.car_id === c.id).reduce((a, p) => a + num(p.amount), 0)
      const billed = cr.reduce((a, r) => a + num(r.total_amount), 0)
      const days = cr.reduce((a, r) => a + num(r.days), 0)
      return { ...c, hires: cr.length, days, billed, revenue, outstanding: billed - revenue }
    }).sort((a, b) => b.revenue - a.revenue)

    const totals = rows.reduce((a, r) => ({
      revenue: a.revenue + r.revenue, billed: a.billed + r.billed,
      hires: a.hires + r.hires, days: a.days + r.days, outstanding: a.outstanding + r.outstanding,
    }), { revenue: 0, billed: 0, hires: 0, days: 0, outstanding: 0 })

    const periodDays = Math.max(1, Math.round((new Date(to) - new Date(from)) / 86400000) + 1)
    const utilisation = cars.data.length ? (totals.days / (cars.data.length * periodDays)) * 100 : 0

    return { rows, totals, chart: rows.slice(0, 8).map((r) => ({ name: r.plate_number, revenue: r.revenue })), utilisation }
  }, [from, to])

  const exportCsv = () => csvDownload(`revenue-${from}-to-${to}.csv`, [
    ['Vehicle', 'Plate', 'Status', 'Hires', 'Days hired', 'Billed', 'Collected', 'Outstanding'],
    ...data.rows.map((r) => [`${r.make} ${r.model}`, r.plate_number, r.status, r.hires, r.days, r.billed, r.revenue, r.outstanding]),
  ])

  if (loading) return <Spinner label="Crunching numbers…" />
  if (error) return <ErrorNote>{error}</ErrorNote>

  return (
    <>
      <PageHeader title="Reports" subtitle="Money generated per car, utilisation and outstanding balances."
        actions={<Button variant="outline" onClick={exportCsv}><Download size={16} /> Export CSV</Button>} />

      <Card className="mb-4 flex flex-wrap items-end gap-3 p-3">
        <div><label className="label">From</label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label">To</label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Collected" value={money(data.totals.revenue)} icon={TrendingUp} tone="green" />
        <StatCard label="Billed" value={money(data.totals.billed)} icon={Wallet} />
        <StatCard label="Outstanding" value={money(data.totals.outstanding)} icon={Wallet} tone="amber" />
        <StatCard label="Fleet utilisation" value={`${data.utilisation.toFixed(1)}%`} icon={Percent} tone="slate" sub={`${data.totals.hires} hires · ${data.totals.days} days`} />
      </div>

      <Card className="mt-5">
        <CardHeader title="Top earning vehicles" />
        <div className="h-72 p-3">
          {data.chart.length === 0 ? <EmptyState title="No revenue in this period" icon={Car} /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="name" fontSize={11} stroke="#94a3b8" />
                <YAxis fontSize={11} stroke="#94a3b8" />
                <Tooltip formatter={(v) => money(v)} />
                <Bar dataKey="revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Revenue per car" subtitle="Billed vs collected in the selected period" />
        <Table head={['Vehicle', 'Plate', 'Status', 'Hires', 'Days', 'Billed', 'Collected', 'Outstanding']}>
          {data.rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="td font-semibold">{r.make} {r.model}</td>
              <td className="td">{r.plate_number}</td>
              <td className="td"><Badge color={{ available: 'green', rented: 'blue', maintenance: 'amber', out_of_service: 'red' }[r.status]}>{r.status.replace('_', ' ')}</Badge></td>
              <td className="td">{r.hires}</td>
              <td className="td">{r.days}</td>
              <td className="td">{money(r.billed)}</td>
              <td className="td font-semibold text-emerald-700">{money(r.revenue)}</td>
              <td className="td font-semibold text-red-600">{money(r.outstanding)}</td>
            </tr>
          ))}
          <tr className="bg-slate-50 font-bold">
            <td className="td" colSpan={3}>TOTAL</td>
            <td className="td">{data.totals.hires}</td>
            <td className="td">{data.totals.days}</td>
            <td className="td">{money(data.totals.billed)}</td>
            <td className="td text-emerald-700">{money(data.totals.revenue)}</td>
            <td className="td text-red-600">{money(data.totals.outstanding)}</td>
          </tr>
        </Table>
      </Card>
    </>
  )
}