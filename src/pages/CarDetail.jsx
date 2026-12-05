import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Pencil, ArrowLeft, Gauge, Fuel, Users2, Settings2, CalendarClock, Wallet } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useSettings } from '../context/SettingsContext'
import { CAR_STATUSES, RENTAL_STATUSES } from '../lib/constants'
import { fmtDate, fmtDateTime, daysUntil, num } from '../lib/format'
import { PageHeader, Card, CardHeader, Badge, Button, Spinner, Table, StatCard, EmptyState, ErrorNote } from '../components/ui'
import CarForm from '../components/CarForm'

export default function CarDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { money } = useSettings()
  const [edit, setEdit] = useState(false)

  const { data, loading, error, reload } = useQuery(async () => {
    const [car, rentals, revenue] = await Promise.all([
      supabase.from('cars').select('*').eq('id', id).single(),
      supabase.from('rentals').select('*, customer:customers(full_name)').eq('car_id', id).order('start_at', { ascending: false }),
      supabase.from('car_revenue').select('*').eq('car_id', id).single(),
    ])
    if (car.error) throw car.error
    return { car: car.data, rentals: rentals.data || [], revenue: revenue.data }
  }, [id])

  if (loading) return <Spinner />
  if (error) return <ErrorNote>{error}</ErrorNote>

  const c = data.car
  const st = CAR_STATUSES.find((s) => s.value === c.status)
  const reg = daysUntil(c.registration_expiry), ins = daysUntil(c.insurance_expiry), srv = daysUntil(c.next_service_date)
  const billed = num(data.revenue?.billed), earned = num(data.revenue?.revenue)

  const Spec = ({ icon: Icon, label, value }) => (
    <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
      <Icon size={16} className="text-slate-400" />
      <div><p className="text-[11px] uppercase text-slate-400">{label}</p><p className="text-sm font-semibold">{value || '—'}</p></div>
    </div>
  )

  return (
    <>
      <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Back
      </button>
      <PageHeader title={`${c.make} ${c.model}`} subtitle={`${c.plate_number} · ${c.category}`}
        actions={<Button onClick={() => setEdit(true)}><Pencil size={16} /> Edit vehicle</Button>} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="h-64 bg-slate-100 sm:h-80">
            {c.image_url ? <img src={c.image_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-slate-300">No photo</div>}
          </div>
          <div className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge color={st?.color}>{st?.label}</Badge>
              <p className="text-2xl font-extrabold text-brand-700">{money(c.daily_rate)}<span className="text-sm font-medium text-slate-400">/day</span></p>
            </div>
            <p className="mt-3 text-sm text-slate-600">{c.description || 'No description provided.'}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <Spec icon={Settings2} label="Transmission" value={c.transmission} />
              <Spec icon={Fuel} label="Fuel" value={c.fuel_type} />
              <Spec icon={Users2} label="Seats" value={c.seats} />
              <Spec icon={Gauge} label="Odometer" value={`${c.odometer || 0} km`} />
              <Spec icon={CalendarClock} label="Year" value={c.year} />
              <Spec icon={Wallet} label="Colour" value={c.color} />
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <StatCard label="Total earned" value={money(earned)} sub={`${data.revenue?.rentals_count || 0} hires`} tone="green" icon={Wallet} />
          <StatCard label="Billed" value={money(billed)} sub={`Outstanding ${money(billed - earned)}`} tone="amber" icon={Wallet} />
          <Card>
            <CardHeader title="Registration & compliance" />
            <div className="space-y-3 p-4 text-sm">
              <Row label="Registration no." value={c.registration_number} />
              <Row label="Registration expiry" value={fmtDate(c.registration_expiry)}
                badge={reg !== null && reg <= 30 ? { color: reg < 0 ? 'red' : 'amber', text: reg < 0 ? 'Expired' : `${reg} days` } : null} />
              <Row label="Insurance expiry" value={fmtDate(c.insurance_expiry)}
                badge={ins !== null && ins <= 30 ? { color: ins < 0 ? 'red' : 'amber', text: ins < 0 ? 'Expired' : `${ins} days` } : null} />
              <Row label="Next service" value={fmtDate(c.next_service_date)}
                badge={srv !== null && srv <= 14 ? { color: srv < 0 ? 'red' : 'amber', text: srv < 0 ? 'Overdue' : `${srv} days` } : null} />
              {c.service_notes && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{c.service_notes}</p>}
            </div>
          </Card>
        </div>
      </div>

      <Card className="mt-5">
        <CardHeader title="Hire history" subtitle="Every contract for this vehicle" />
        {data.rentals.length === 0 ? <EmptyState title="No hires yet" /> : (
          <Table head={['Reference', 'Customer', 'Pick-up', 'Return', 'Status', 'Total']}>
            {data.rentals.map((r) => {
              const rs = RENTAL_STATUSES.find((s) => s.value === r.status)
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="td"><Link className="link font-semibold" to={`/rentals/${r.id}`}>{r.reference}</Link></td>
                  <td className="td">{r.customer?.full_name}</td>
                  <td className="td">{fmtDateTime(r.start_at)}</td>
                  <td className="td">{fmtDateTime(r.actual_return_at || r.end_at)}</td>
                  <td className="td"><Badge color={rs?.color}>{rs?.label}</Badge></td>
                  <td className="td font-semibold">{money(r.total_amount)}</td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>

      {edit && <CarForm open={edit} car={c} onClose={() => setEdit(false)} onSaved={reload} />}
    </>
  )
}

function Row({ label, value, badge }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="flex items-center gap-2 font-semibold">{value || '—'}{badge && <Badge color={badge.color}>{badge.text}</Badge>}</span>
    </div>
  )
}