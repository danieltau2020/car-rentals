import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Search, FileDown, Mail, Plus, Lock, Ban, Eye } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useSettings } from '../context/SettingsContext'
import { INVOICE_STATUSES } from '../lib/constants'
import { fmtDate, fmtDateTime, money as fm, num } from '../lib/format'
import { buildInvoicePdf, downloadPdf } from '../lib/pdf'
import { sendMail, emailWrap } from '../lib/email'
import { PageHeader, Button, Input, Select, Card, Table, Badge, Spinner, EmptyState, Modal, ErrorNote } from '../components/ui'
import PaymentForm from '../components/PaymentForm'

export default function Invoices() {
  const { settings, money, currency } = useSettings()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [view, setView] = useState(null)
  const [payFor, setPayFor] = useState(null)
  const [busy, setBusy] = useState('')

  const { data, loading, error, reload } = useQuery(async () => {
    const { data, error } = await supabase.from('invoices')
      .select('*, customer:customers(*), rental:rentals(*, car:cars(*), customer:customers(*)), payments:payments(*)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data.map((i) => {
      const paid = (i.payments || []).reduce((a, p) => a + num(p.amount), 0)
      return { ...i, paid, balance: num(i.total_amount) - paid }
    })
  }, [])

  const list = (data || []).filter((i) =>
    `${i.number} ${i.customer?.full_name || ''} ${i.rental?.reference || ''}`.toLowerCase().includes(q.toLowerCase())
    && (!status || i.status === status))

  const pdf = (i) => downloadPdf(buildInvoicePdf(i, settings), `${i.number}.pdf`)

  const email = async (i) => {
    const to = i.customer?.email || i.rental?.customer?.email
    if (!to) return toast.error('Customer has no email address')
    setBusy(i.id)
    try {
      await sendMail({
        to, subject: `Invoice ${i.number} — ${settings.company_name}`,
        html: emailWrap(settings, `Invoice ${i.number}`,
          `<p>Hi ${i.customer?.full_name || 'there'},</p>
           <p>Attached is invoice <b>${i.number}</b> dated ${fmtDate(i.issue_date)}.</p>
           <p><b>Total:</b> ${fm(i.total_amount, currency)}<br/>
              <b>Paid:</b> ${fm(i.paid, currency)}<br/>
              <b>Balance:</b> ${fm(i.balance, currency)}</p>
           <p>Due: <b>${fmtDate(i.due_date)}</b></p>`),
        doc: buildInvoicePdf(i, settings), filename: `${i.number}.pdf`, replyTo: settings.email,
      })
      toast.success(`Emailed to ${to}`)
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const setStatusOf = async (i, s) => {
    const { error: e } = await supabase.from('invoices').update({ status: s }).eq('id', i.id)
    if (e) return toast.error(e.message)
    toast.success(`Invoice ${s}`); setView(null); reload()
  }

  return (
    <>
      <PageHeader title="Invoices" subtitle="Open, part-paid, paid and closed invoices." />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <Input className="pl-9" placeholder="Search invoice, customer or hire…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="sm:w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {INVOICE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Card>

      <Card>
        {loading ? <Spinner /> : error ? <div className="p-4"><ErrorNote>{error}</ErrorNote></div> : list.length === 0 ? (
          <EmptyState title="No invoices" message="Generate an invoice from any hire record." />
        ) : (
          <Table head={['Number', 'Customer', 'Hire', 'Issued', 'Due', 'Total', 'Paid', 'Balance', 'Status', 'Actions']}>
            {list.map((i) => {
              const st = INVOICE_STATUSES.find((s) => s.value === i.status)
              return (
                <tr key={i.id} className="hover:bg-slate-50">
                  <td className="td font-semibold">{i.number}</td>
                  <td className="td">{i.customer?.full_name}</td>
                  <td className="td"><Link className="link" to={`/rentals/${i.rental_id}`}>{i.rental?.reference}</Link></td>
                  <td className="td">{fmtDate(i.issue_date)}</td>
                  <td className="td">{fmtDate(i.due_date)}</td>
                  <td className="td font-semibold">{money(i.total_amount)}</td>
                  <td className="td text-emerald-700">{money(i.paid)}</td>
                  <td className="td font-semibold text-red-600">{money(i.balance)}</td>
                  <td className="td"><Badge color={st?.color}>{st?.label}</Badge></td>
                  <td className="td">
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setView(i)}><Eye size={14} /></Button>
                      <Button size="sm" variant="ghost" onClick={() => pdf(i)}><FileDown size={14} /></Button>
                      <Button size="sm" variant="ghost" loading={busy === i.id} onClick={() => email(i)}><Mail size={14} /></Button>
                      {i.balance > 0 && !['closed', 'void'].includes(i.status) && (
                        <Button size="sm" variant="ghost" className="text-emerald-700" onClick={() => setPayFor(i)}><Plus size={14} /></Button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>

      {/* invoice preview */}
      <Modal open={!!view} onClose={() => setView(null)} size="lg" title={view?.number}
        footer={view && <>
          <Button variant="outline" onClick={() => pdf(view)}><FileDown size={15} /> PDF</Button>
          <Button variant="outline" onClick={() => email(view)}><Mail size={15} /> Email</Button>
          {!['closed', 'void'].includes(view.status) && <>
            <Button variant="ghost" className="text-red-600" onClick={() => setStatusOf(view, 'void')}><Ban size={15} /> Void</Button>
            <Button variant="secondary" onClick={() => setStatusOf(view, 'closed')}><Lock size={15} /> Close invoice</Button>
          </>}
        </>}>
        {view && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap justify-between gap-3 rounded-lg bg-slate-50 p-3">
              <div><p className="text-xs text-slate-400">CUSTOMER</p><p className="font-bold">{view.customer?.full_name}</p><p>{view.customer?.email}</p></div>
              <div><p className="text-xs text-slate-400">HIRE</p><p className="font-bold">{view.rental?.reference}</p>
                <p>{view.rental?.car?.make} {view.rental?.car?.model} · {view.rental?.car?.plate_number}</p>
                <p className="text-xs text-slate-500">{fmtDateTime(view.rental?.start_at)} → {fmtDateTime(view.rental?.end_at)}</p></div>
            </div>
            <Table head={['Description', 'Days', 'Rate', 'Amount']}>
              <tr>
                <td className="td">Car hire — {view.rental?.car?.make} {view.rental?.car?.model}</td>
                <td className="td">{view.rental?.days}</td>
                <td className="td">{money(view.rental?.daily_rate)}</td>
                <td className="td">{money(view.subtotal)}</td>
              </tr>
            </Table>
            <div className="ml-auto w-full max-w-xs space-y-1">
              <Line k="Subtotal" v={money(view.subtotal)} />
              {num(view.discount) > 0 && <Line k="Discount" v={`- ${money(view.discount)}`} />}
              {num(view.extra_charges) > 0 && <Line k="Extra charges" v={money(view.extra_charges)} />}
              <Line k={`Tax (${view.tax_rate}%)`} v={money(view.tax_amount)} />
              <Line k="Total" v={money(view.total_amount)} bold />
              <Line k="Paid" v={money(view.paid)} />
              <Line k="Balance" v={money(view.balance)} bold />
            </div>
            <div>
              <p className="mb-2 font-bold">Payments</p>
              {(view.payments || []).length === 0 ? <p className="text-slate-500">No payments recorded.</p> : (
                <Table head={['Date', 'Method', 'Reference', 'Amount']}>
                  {view.payments.map((p) => (
                    <tr key={p.id}><td className="td">{fmtDate(p.paid_at)}</td><td className="td capitalize">{p.method?.replace('_', ' ')}</td>
                      <td className="td">{p.reference || '—'}</td><td className="td">{money(p.amount)}</td></tr>
                  ))}
                </Table>
              )}
            </div>
          </div>
        )}
      </Modal>

      {payFor && (
        <PaymentForm open rental={{ ...payFor.rental, id: payFor.rental_id }} balance={payFor.balance}
          onClose={() => setPayFor(null)} onSaved={() => { setPayFor(null); reload() }} />
      )}
    </>
  )
}

const Line = ({ k, v, bold }) => (
  <div className={`flex justify-between ${bold ? 'border-t border-slate-200 pt-1 font-bold' : 'text-slate-600'}`}>
    <span>{k}</span><span>{v}</span>
  </div>
)