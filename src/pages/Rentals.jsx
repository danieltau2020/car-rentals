import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, Search, LogOut, LogIn, KeyRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useSettings } from '../context/SettingsContext'
import { RENTAL_STATUSES } from '../lib/constants'
import { fmtDateTime, num } from '../lib/format'
import { PageHeader, Button, Input, Select, Card, Table, Badge, Spinner, EmptyState, ErrorNote } from '../components/ui'
import RentalForm from '../components/RentalForm'
import CheckInModal from '../components/CheckInModal'

export default function Rentals() {
  const { money } = useSettings()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(false)
  const [checkIn, setCheckIn] = useState(null)

  const { data, loading, error, reload } = useQuery(async () => {
    const [rentals, cars, customers, balances] = await Promise.all([
      supabase.from('rentals').select('*, car:cars(id,make,model,plate_number), customer:customers(id,full_name,email,phone)').order('created_at', { ascending: false }),
      supabase.from('cars').select('*').order('make'),
      supabase.from('customers').select('*').order('full_name'),
      supabase.from('rental_balances').select('*'),
    ])
    for (const r of [rentals, cars, customers, balances]) if (r.error) throw new Error(r.error.message)
    const map = Object.fromEntries(balances.data.map((b) => [b.rental_id, b]))
    return { rentals: rentals.data.map((r) => ({ ...r, fin: map[r.id] })), cars: cars.data, customers: customers.data }
  }, [])

  const checkOut = async (r) => {
    const { error: e } = await supabase.from('rentals')
      .update({ status: 'active', checked_out_at: new Date().toISOString() }).eq('id', r.id)
    if (e) return toast.error(e.message)
    toast.success(`${r.car?.plate_number} checked out`)
    reload()
  }

  const list = (data?.rentals || []).filter((r) => {
    const s = `${r.reference} ${r.customer?.full_name || ''} ${r.car?.plate_number || ''}`.toLowerCase()
    return s.includes(q.toLowerCase()) && (!status || r.status === status)
  })

  const stateOf = (r) => {
    if (r.status === 'active' && new Date(r.end_at) < new Date()) return { color: 'red', label: 'Overdue' }
    return RENTAL_STATUSES.find((s) => s.value === r.status) || {}
  }

  return (
    <>
      <PageHeader title="Hires · check-in / check-out" subtitle="Book vehicles, release them and take them back."
        actions={<Button onClick={() => setOpen(true)}><Plus size={16} /> New hire</Button>} />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <Input className="pl-9" placeholder="Search reference, customer or plate…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="sm:w-52" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {RENTAL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Card>

      <Card>
        {loading ? <Spinner /> : error ? <div className="p-4"><ErrorNote>{error}</ErrorNote></div> : list.length === 0 ? (
          <EmptyState icon={KeyRound} title="No hires found" message="Create a booking to get started." />
        ) : (
          <Table head={['Reference', 'Customer', 'Vehicle', 'Pick-up', 'Return', 'Status', 'Total', 'Balance', 'Actions']}>
            {list.map((r) => {
              const st = stateOf(r)
              const bal = num(r.fin?.balance_amount)
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="td"><Link to={`/rentals/${r.id}`} className="link font-semibold">{r.reference}</Link></td>
                  <td className="td">{r.customer?.full_name}</td>
                  <td className="td">{r.car?.make} {r.car?.model}<div className="text-xs text-slate-400">{r.car?.plate_number}</div></td>
                  <td className="td">{fmtDateTime(r.start_at)}</td>
                  <td className="td">{fmtDateTime(r.actual_return_at || r.end_at)}</td>
                  <td className="td"><Badge color={st.color}>{st.label}</Badge></td>
                  <td className="td font-semibold">{money(r.total_amount)}</td>
                  <td className="td">{bal > 0 ? <span className="font-semibold text-red-600">{money(bal)}</span> : <Badge color="green">Paid</Badge>}</td>
                  <td className="td">
                    <div className="flex gap-1">
                      {r.status === 'reserved' && <Button size="sm" variant="success" onClick={() => checkOut(r)}><LogOut size={14} /> Check out</Button>}
                      {r.status === 'active' && <Button size="sm" onClick={() => setCheckIn(r)}><LogIn size={14} /> Check in</Button>}
                      <Link to={`/rentals/${r.id}`} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">Open</Link>
                    </div>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>

      {open && (
        <RentalForm open={open} cars={data.cars} customers={data.customers}
          onClose={() => setOpen(false)} onSaved={reload} />
      )}
      {checkIn && <CheckInModal open rental={checkIn} onClose={() => setCheckIn(null)} onSaved={reload} />}
    </>
  )
}