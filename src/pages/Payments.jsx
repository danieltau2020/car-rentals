import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, Search, Trash2, Download, CreditCard } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { PAYMENT_METHODS } from '../lib/constants'
import { fmtDateTime, num, csvDownload } from '../lib/format'
import { PageHeader, Button, Input, Select, Card, Table, Spinner, EmptyState, StatCard, Modal, ErrorNote } from '../components/ui'
import PaymentForm from '../components/PaymentForm'

export default function Payments() {
  const { isAdmin } = useAuth()
  const { money } = useSettings()
  const [q, setQ] = useState('')
  const [method, setMethod] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)

  const { data, loading, error, reload } = useQuery(async () => {
    const [pays, rentals] = await Promise.all([
      supabase.from('payments').select('*, rental:rentals(id,reference,total_amount,car:cars(make,model,plate_number),customer:customers(full_name))').order('paid_at', { ascending: false }),
      supabase.from('rentals').select('id,reference,total_amount,customer:customers(full_name),car:cars(plate_number)').neq('status', 'cancelled').order('created_at', { ascending: false }),
    ])
    if (pays.error) throw pays.error
    return { payments: pays.data, rentals: rentals.data || [] }
  }, [])

  const list = (data?.payments || []).filter((p) => {
    const s = `${p.rental?.reference || ''} ${p.rental?.customer?.full_name || ''} ${p.reference || ''}`.toLowerCase()
    const d = p.paid_at?.slice(0, 10)
    return s.includes(q.toLowerCase()) && (!method || p.method === method) && (!from || d >= from) && (!to || d <= to)
  })

  const total = list.reduce((a, p) => a + num(p.amount), 0)

  const remove = async (p) => {
    const { error: e } = await supabase.from('payments').delete().eq('id', p.id)
    if (e) return toast.error(e.message)
    toast.success('Payment deleted'); setConfirm(null); reload()
  }

  const exportCsv = () => csvDownload('payments.csv', [
    ['Date', 'Hire', 'Customer', 'Car', 'Method', 'Reference', 'Amount'],
    ...list.map((p) => [p.paid_at, p.rental?.reference, p.rental?.customer?.full_name, p.rental?.car?.plate_number, p.method, p.reference, p.amount]),
  ])

  return (
    <>
      <PageHeader title="Payments" subtitle="Every receipt, tracked against each hire."
        actions={<>
          <Button variant="outline" onClick={exportCsv}><Download size={16} /> CSV</Button>
          <Button onClick={() => setOpen(true)}><Plus size={16} /> Record payment</Button>
        </>} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Receipts listed" value={list.length} icon={CreditCard} />
        <StatCard label="Total collected" value={money(total)} tone="green" />
        <StatCard label="Average receipt" value={money(list.length ? total / list.length : 0)} tone="slate" />
      </div>

      <Card className="mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <Input className="pl-9" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">All methods</option>
          {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </Select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </Card>

      <Card>
        {loading ? <Spinner /> : error ? <div className="p-4"><ErrorNote>{error}</ErrorNote></div> : list.length === 0 ? (
          <EmptyState title="No payments" message="Record your first receipt." />
        ) : (
          <Table head={['Date', 'Hire', 'Customer', 'Vehicle', 'Method', 'Reference', 'Amount', isAdmin ? '' : null].filter(Boolean)}>
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="td">{fmtDateTime(p.paid_at)}</td>
                <td className="td"><Link className="link" to={`/rentals/${p.rental?.id}`}>{p.rental?.reference}</Link></td>
                <td className="td">{p.rental?.customer?.full_name}</td>
                <td className="td">{p.rental?.car?.plate_number}</td>
                <td className="td capitalize">{p.method?.replace('_', ' ')}</td>
                <td className="td">{p.reference || '—'}</td>
                <td className="td font-semibold text-emerald-700">{money(p.amount)}</td>
                {isAdmin && <td className="td"><Button size="sm" variant="ghost" className="text-red-600" onClick={() => setConfirm(p)}><Trash2 size={14} /></Button></td>}
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {open && <PaymentForm open rentals={data.rentals} onClose={() => setOpen(false)} onSaved={reload} />}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} size="sm" title="Delete payment?"
        footer={<><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={() => remove(confirm)}>Delete</Button></>}>
        <p className="text-sm">This will reopen the invoice balance for {confirm?.rental?.reference}.</p>
      </Modal>
    </>
  )
}