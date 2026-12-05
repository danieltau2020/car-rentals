import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Car, KeyRound, AlertTriangle, Wallet, TrendingUp, Wrench, CalendarClock, Users } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useSettings } from '../context/SettingsContext'
import { fmtDateTime, daysUntil, num } from '../lib/format'
import { PageHeader, StatCard, Card, CardHeader, Spinner, Badge, Table, EmptyState, ErrorNote } from '../components/ui'

const PIE = ['#10b981', '#3377ff', '#f59e0b', '#ef4444']

export default function Dashboard() {
  const { money } = useSettings()

  const { data, loading, error } = useQuery(async () => {
    const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1)
    const [cars, rentals, payments, balances, customers] = await Promise.all([
      supabase.from('cars').select('*'),
      supabase.from('rentals').select('*, car:cars(make,model,plate_number), customer:customers(full_name,email,phone)').neq('status', 'cancelled'),
      supabase.from('payments').select('amount,paid_at').gte('paid_at', since.toISOString()),
      supabase.from('rental_balances').select('*'),
      supabase.from('customers').select('id', { count: 'exact', head: true }),
    ])
    for (const r of [cars, rentals, payments, balances]) if (r.error) throw new Error(r.error.message)
    return { cars: cars.data, rentals: rentals.data, payments: payments.data, balances: balances.data, customerCount: customers.count || 0 }
  }, [])

  const stats = useMemo(() => {
    if (!data) return null
    const { cars, rentals, payments, balances } = data
    const now = new Date()
    const monthKey = now.toISOString().slice(0, 7)
    const byStatus = (s) => cars.filter((c) => c.status === s).length
    const active = rentals.filter((r) => r.status === 'active')
    const overdue = active.filter((r) => new Date(r.end_at) < now)
    const dueSoon = active.filter((r) => { const h = (new Date(r.end_at) - now) / 36e5; return h >= 0 && h <= 24 })
    const outstanding = balances.reduce((a, b) => a + num(b.balance_amount), 0)
    const monthRevenue = payments.filter((p) => p.paid_at?.slice(0, 7) === monthKey).reduce((a, p) => a + num(p.amount), 0)
    const totalRevenue = payments.reduce((a, p) => a + num(p.amount), 0)

    const months = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i)
      const key = d.toISOString().slice(0, 7)
      months.push({
        month: d.toLocaleString(undefined, { month: 'short' }),
        revenue: payments.filter((p) => p.paid_at?.slice(0, 7) === key).reduce((a, p) => a + num(p.amount), 0),
      })
    }
    const compliance = cars
      .filter((c) => (daysUntil(c.registration_expiry) ?? 999) <= 30 || (daysUntil(c.insurance_expiry) ?? 999) <= 30)
      .sort((a, b) => (daysUntil(a.registration_expiry) ?? 999) - (daysUntil(b.registration_expiry) ?? 999))

    return {
      total: cars.length, available: byStatus('available'), rented: byStatus('rented'),
      maintenance: byStatus('maintenance'), out: byStatus('out_of_service'),
      active: active.length, overdue, dueSoon, outstanding, monthRevenue, totalRevenue, months, compliance,
      pie: [
        { name: 'Available', value: byStatus('available') },
        { name: 'On hire', value: byStatus('rented') },
        { name: 'Maintenance', value: byStatus('maintenance') },
        { name: 'Out of service', value: byStatus('out_of_service') },
      ].filter((p) => p.value > 0),
    }
  }, [data])

  if (loading) return <Spinner label="Loading dashboard…" />
  if (error) return <ErrorNote>{error}</ErrorNote>

  return (
    <>
      <PageHeader title="Operations dashboard" subtitle="Live view of your fleet, hires and cash flow." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Fleet size" value={stats.total} icon={Car} sub={`${stats.available} available · ${stats.out + stats.maintenance} off-road`} />
        <StatCard label="Cars on hire" value={stats.rented} icon={KeyRound} tone="brand" sub={`${stats.active} active contracts`} />
        <StatCard label="Overdue returns" value={stats.overdue.length} icon={AlertTriangle} tone={stats.overdue.length ? 'red' : 'green'} sub={`${stats.dueSoon.length} due in 24h`} />
        <StatCard label="Outstanding" value={money(stats.outstanding)} icon={Wallet} tone="amber" sub="Unpaid hire balances" />
        <StatCard label="Revenue this month" value={money(stats.monthRevenue)} icon={TrendingUp} tone="green" />
        <StatCard label="Revenue (6 months)" value={money(stats.totalRevenue)} icon={TrendingUp} tone="green" />
        <StatCard label="In service" value={stats.available + stats.rented} icon={Wrench} tone="slate" sub={`${stats.out} out of service`} />
        <StatCard label="Customers" value={data.customerCount} icon={Users} tone="slate" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Money collected" subtitle="Payments received over the last 6 months" />
          <div className="h-64 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.months}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="month" fontSize={12} stroke="#94a3b8" />
                <YAxis fontSize={12} stroke="#94a3b8" />
                <Tooltip formatter={(v) => money(v)} />
                <Bar dataKey="revenue" fill="#1d55f5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Fleet status" />
          <div className="h-64 p-3">
            {stats.pie.length === 0 ? <EmptyState title="No vehicles yet" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {stats.pie.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap gap-2 px-4 pb-4">
            {stats.pie.map((p, i) => (
              <span key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE[i % PIE.length] }} />{p.name} ({p.value})
              </span>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Returns needing attention" subtitle="Overdue and due within 24 hours"
            action={<Link to="/rentals" className="link text-sm">All hires →</Link>} />
          {stats.overdue.length + stats.dueSoon.length === 0
            ? <EmptyState title="All clear" message="No overdue or imminent returns." />
            : (
              <Table head={['Hire', 'Customer', 'Car', 'Return', 'State']}>
                {[...stats.overdue, ...stats.dueSoon].slice(0, 8).map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="td"><Link className="link font-semibold" to={`/rentals/${r.id}`}>{r.reference}</Link></td>
                    <td className="td">{r.customer?.full_name}</td>
                    <td className="td">{r.car?.plate_number}</td>
                    <td className="td">{fmtDateTime(r.end_at)}</td>
                    <td className="td">
                      <Badge color={new Date(r.end_at) < new Date() ? 'red' : 'amber'}>
                        {new Date(r.end_at) < new Date() ? 'Overdue' : 'Due soon'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
        </Card>

        <Card>
          <CardHeader title="Registration / insurance expiring" subtitle="Next 30 days"
            action={<Link to="/fleet" className="link text-sm">Fleet →</Link>} />
          {stats.compliance.length === 0
            ? <EmptyState title="Nothing expiring" message="All vehicle papers are up to date." icon={CalendarClock} />
            : (
              <Table head={['Vehicle', 'Plate', 'Reg. expiry', 'Insurance']}>
                {stats.compliance.slice(0, 8).map((c) => {
                  const dr = daysUntil(c.registration_expiry), di = daysUntil(c.insurance_expiry)
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="td"><Link className="link" to={`/fleet/${c.id}`}>{c.make} {c.model}</Link></td>
                      <td className="td">{c.plate_number}</td>
                      <td className="td">{dr !== null && dr <= 30 ? <Badge color={dr < 0 ? 'red' : 'amber'}>{dr < 0 ? `${-dr}d overdue` : `${dr}d left`}</Badge> : '—'}</td>
                      <td className="td">{di !== null && di <= 30 ? <Badge color={di < 0 ? 'red' : 'amber'}>{di < 0 ? `${-di}d overdue` : `${di}d left`}</Badge> : '—'}</td>
                    </tr>
                  )
                })}
              </Table>
            )}
        </Card>
      </div>
    </>
  )
}