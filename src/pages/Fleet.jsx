import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, Search, Pencil, Trash2, Car as CarIcon, Wrench, Power } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useSettings } from '../context/SettingsContext'
import { CAR_STATUSES } from '../lib/constants'
import { daysUntil } from '../lib/format'
import { PageHeader, Button, Input, Select, Card, Badge, Spinner, EmptyState, Modal, ErrorNote } from '../components/ui'
import CarForm from '../components/CarForm'

export default function Fleet() {
  const { money } = useSettings()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)

  const { data: cars, loading, error, reload } = useQuery(async () => {
    const { data, error } = await supabase.from('cars').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return data
  }, [])

  const list = (cars || []).filter((c) => {
    const s = `${c.make} ${c.model} ${c.plate_number} ${c.category}`.toLowerCase()
    return s.includes(q.toLowerCase()) && (!status || c.status === status)
  })

  const meta = (s) => CAR_STATUSES.find((x) => x.value === s) || CAR_STATUSES[0]

  const toggleService = async (car) => {
    const next = car.status === 'out_of_service' ? 'available' : 'out_of_service'
    const { error: e } = await supabase.from('cars').update({ status: next }).eq('id', car.id)
    if (e) return toast.error(e.message)
    toast.success(next === 'out_of_service' ? 'Vehicle isolated from service' : 'Vehicle returned to service')
    reload()
  }

  const remove = async (car) => {
    const { error: e } = await supabase.from('cars').delete().eq('id', car.id)
    if (e) return toast.error('Cannot delete: this vehicle has hire records. Mark it out of service instead.')
    toast.success('Vehicle deleted'); setConfirm(null); reload()
  }

  return (
    <>
      <PageHeader title="Fleet" subtitle={`${cars?.length || 0} vehicles · photos, rates, registration & service state`}
        actions={<Button onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> Add vehicle</Button>} />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <Input className="pl-9" placeholder="Search make, model or plate…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="sm:w-56" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {CAR_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Card>

      {loading ? <Spinner /> : error ? <ErrorNote>{error}</ErrorNote> : list.length === 0 ? (
        <Card><EmptyState icon={CarIcon} title="No vehicles found" message="Add your first car to start hiring."
          action={<Button className="mt-2" onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> Add vehicle</Button>} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((c) => {
            const reg = daysUntil(c.registration_expiry)
            const st = meta(c.status)
            return (
              <Card key={c.id} className="flex flex-col overflow-hidden">
                <Link to={`/fleet/${c.id}`} className="relative block h-40 bg-slate-100">
                  {c.image_url
                    ? <img src={c.image_url} alt={`${c.make} ${c.model}`} className="h-full w-full object-cover" loading="lazy" />
                    : <div className="grid h-full place-items-center text-slate-300"><CarIcon size={40} /></div>}
                  <div className="absolute left-2 top-2"><Badge color={st.color}>{st.label}</Badge></div>
                  {reg !== null && reg <= 30 && (
                    <div className="absolute right-2 top-2"><Badge color={reg < 0 ? 'red' : 'amber'}>{reg < 0 ? 'Reg. expired' : `Reg. ${reg}d`}</Badge></div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <Link to={`/fleet/${c.id}`} className="font-bold text-slate-900 hover:text-brand-700">
                    {c.make} {c.model} <span className="text-xs font-normal text-slate-400">{c.year}</span>
                  </Link>
                  <p className="text-xs text-slate-500">{c.plate_number} · {c.category} · {c.transmission}</p>
                  <p className="mt-2 line-clamp-2 text-xs text-slate-500">{c.description || 'No description'}</p>
                  <p className="mt-3 text-lg font-extrabold text-brand-700">{money(c.daily_rate)}<span className="text-xs font-medium text-slate-400">/day</span></p>
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                    <Button size="sm" variant="outline" onClick={() => { setEditing(c); setOpen(true) }}><Pencil size={14} /> Edit</Button>
                    {c.status !== 'rented' && (
                      <Button size="sm" variant="ghost" onClick={() => toggleService(c)}>
                        {c.status === 'out_of_service' ? <><Power size={14} /> Restore</> : <><Wrench size={14} /> Isolate</>}
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setConfirm(c)}><Trash2 size={14} /></Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {open && <CarForm open={open} car={editing} onClose={() => setOpen(false)} onSaved={reload} />}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} size="sm" title="Delete vehicle?"
        footer={<>
          <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => remove(confirm)}>Delete</Button>
        </>}>
        <p className="text-sm text-slate-600">
          Permanently delete <b>{confirm?.make} {confirm?.model}</b> ({confirm?.plate_number})?
          Vehicles with hire history cannot be deleted — isolate them instead.
        </p>
      </Modal>
    </>
  )
}