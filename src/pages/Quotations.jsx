import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, Search, FileDown, Mail, Pencil, ArrowRightLeft, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { QUOTE_STATUSES } from '../lib/constants'
import { fmtDate, money as fm } from '../lib/format'
import { buildQuotePdf, downloadPdf } from '../lib/pdf'
import { sendMail, emailWrap } from '../lib/email'
import { PageHeader, Button, Input, Select, Card, Table, Badge, Spinner, EmptyState, ErrorNote } from '../components/ui'
import QuotationForm from '../components/QuotationForm'

export default function Quotations() {
  const { user } = useAuth()
  const { settings, money, currency } = useSettings()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState('')

  const { data, loading, error, reload } = useQuery(async () => {
    const [quotes, cars, customers] = await Promise.all([
      supabase.from('quotations').select('*, car:cars(*), customer:customers(*)').order('created_at', { ascending: false }),
      supabase.from('cars').select('*'),
      supabase.from('customers').select('*').order('full_name'),
    ])
    for (const r of [quotes, cars, customers]) if (r.error) throw new Error(r.error.message)
    return { quotes: quotes.data, cars: cars.data, customers: customers.data }
  }, [])

  const list = (data?.quotes || []).filter((x) =>
    `${x.number} ${x.customer?.full_name || ''}`.toLowerCase().includes(q.toLowerCase()) && (!status || x.status === status))

  const pdf = (x) => downloadPdf(buildQuotePdf(x, settings), `${x.number}.pdf`)

  const email = async (x) => {
    if (!x.customer?.email) return toast.error('Customer has no email address')
    setBusy(x.id)
    try {
      await sendMail({
        to: x.customer.email,
        subject: `Quotation ${x.number} — ${settings.company_name}`,
        html: emailWrap(settings, `Quotation ${x.number}`,
          `<p>Hi ${x.customer.full_name},</p>
           <p>Attached is your quotation for <b>${x.car ? `${x.car.make} ${x.car.model}` : 'car hire'}</b>
           for ${x.days} day(s).</p>
           <p><b>Total: ${fm(x.total_amount, currency)}</b><br/>Valid until ${fmtDate(x.valid_until)}.</p>
           <p>Reply to this email to confirm your booking.</p>`),
        doc: buildQuotePdf(x, settings), filename: `${x.number}.pdf`, replyTo: settings.email,
      })
      await supabase.from('quotations').update({ status: 'sent' }).eq('id', x.id)
      toast.success('Quotation emailed'); reload()
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const convert = async (x) => {
    setBusy(x.id)
    try {
      if (!x.car_id) throw new Error('Set a vehicle on the quotation before converting')
      const { data: r, error: e } = await supabase.from('rentals').insert({
        car_id: x.car_id, customer_id: x.customer_id, start_at: x.start_at, end_at: x.end_at,
        days: x.days, daily_rate: x.daily_rate, subtotal: x.subtotal, discount: x.discount,
        extra_charges: x.extra_charges, tax_rate: x.tax_rate, tax_amount: x.tax_amount,
        total_amount: x.total_amount, status: 'reserved', notes: `From quotation ${x.number}`, created_by: user.id,
      }).select().single()
      if (e) throw e
      await supabase.from('quotations').update({ status: 'converted', rental_id: r.id }).eq('id', x.id)
      toast.success('Converted to a hire')
      navigate(`/rentals/${r.id}`)
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const remove = async (x) => {
    if (!window.confirm(`Delete ${x.number}?`)) return
    const { error: e } = await supabase.from('quotations').delete().eq('id', x.id)
    if (e) return toast.error(e.message)
    toast.success('Deleted'); reload()
  }

  return (
    <>
      <PageHeader title="Quotations" subtitle="Create, email and convert quotes into hires."
        actions={<Button onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> New quotation</Button>} />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <Input className="pl-9" placeholder="Search number or customer…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="sm:w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {QUOTE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Card>

      <Card>
        {loading ? <Spinner /> : error ? <div className="p-4"><ErrorNote>{error}</ErrorNote></div> : list.length === 0 ? (
          <EmptyState title="No quotations" message="Send a professional PDF quote in seconds." />
        ) : (
          <Table head={['Number', 'Customer', 'Vehicle', 'Days', 'Total', 'Valid until', 'Status', 'Actions']}>
            {list.map((x) => {
              const st = QUOTE_STATUSES.find((s) => s.value === x.status)
              return (
                <tr key={x.id} className="hover:bg-slate-50">
                  <td className="td font-semibold">{x.number}</td>
                  <td className="td">{x.customer?.full_name || '—'}</td>
                  <td className="td">{x.car ? `${x.car.make} ${x.car.model}` : 'Any'}</td>
                  <td className="td">{x.days}</td>
                  <td className="td font-semibold">{money(x.total_amount)}</td>
                  <td className="td">{fmtDate(x.valid_until)}</td>
                  <td className="td"><Badge color={st?.color}>{st?.label}</Badge></td>
                  <td className="td">
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => pdf(x)}><FileDown size={14} /></Button>
                      <Button size="sm" variant="ghost" loading={busy === x.id} onClick={() => email(x)}><Mail size={14} /></Button>
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(x); setOpen(true) }}><Pencil size={14} /></Button>
                      {x.status !== 'converted' && <Button size="sm" variant="ghost" className="text-emerald-700" onClick={() => convert(x)}><ArrowRightLeft size={14} /></Button>}
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(x)}><Trash2 size={14} /></Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>

      {open && <QuotationForm open quote={editing} cars={data.cars} customers={data.customers} onClose={() => setOpen(false)} onSaved={reload} />}
    </>
  )
}