import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, LogIn, LogOut, Plus, FileDown, Mail, Receipt, Pencil, BellRing, XCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { RENTAL_STATUSES, PAYMENT_METHODS } from '../lib/constants'
import { fmtDate, fmtDateTime, money as fm, num } from '../lib/format'
import { buildInvoicePdf, buildRentalPdf, downloadPdf } from '../lib/pdf'
import { sendMail, emailWrap } from '../lib/email'
import { PageHeader, Card, CardHeader, Button, Badge, Spinner, Table, StatCard, EmptyState, Modal, ErrorNote } from '../components/ui'
import PaymentForm from '../components/PaymentForm'
import CheckInModal from '../components/CheckInModal'
import RentalForm from '../components/RentalForm'

export default function RentalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { settings, money, currency } = useSettings()
  const [pay, setPay] = useState(false)
  const [checkIn, setCheckIn] = useState(false)
  const [edit, setEdit] = useState(false)
  const [busy, setBusy] = useState('')

  const { data, loading, error, reload } = useQuery(async () => {
    const [r, pays, inv, cars, custs] = await Promise.all([
      supabase.from('rentals').select('*, car:cars(*), customer:customers(*)').eq('id', id).single(),
      supabase.from('payments').select('*').eq('rental_id', id).order('paid_at', { ascending: false }),
      supabase.from('invoices').select('*').eq('rental_id', id).neq('status', 'void').maybeSingle(),
      supabase.from('cars').select('*'),
      supabase.from('customers').select('*'),
    ])
    if (r.error) throw r.error
    const paid = (pays.data || []).reduce((a, p) => a + num(p.amount), 0)
    return { rental: r.data, payments: pays.data || [], invoice: inv.data, paid, balance: num(r.data.total_amount) - paid, cars: cars.data, customers: custs.data }
  }, [id])

  if (loading) return <Spinner />
  if (error) return <ErrorNote>{error}</ErrorNote>

  const { rental: r, payments, invoice, paid, balance } = data
  const st = RENTAL_STATUSES.find((s) => s.value === r.status)

  const checkOut = async () => {
    const { error: e } = await supabase.from('rentals').update({ status: 'active', checked_out_at: new Date().toISOString() }).eq('id', r.id)
    if (e) return toast.error(e.message)
    toast.success('Vehicle checked out'); reload()
  }

  const cancel = async () => {
    if (!window.confirm('Cancel this hire?')) return
    const { error: e } = await supabase.from('rentals').update({ status: 'cancelled' }).eq('id', r.id)
    if (e) return toast.error(e.message)
    toast.success('Hire cancelled'); reload()
  }

  const makeInvoice = async () => {
    setBusy('inv')
    try {
      if (invoice) { toast('Invoice already exists'); return }
      const due = new Date(); due.setDate(due.getDate() + (settings.payment_terms_days || 7))
      const { error: e } = await supabase.from('invoices').insert({
        rental_id: r.id, customer_id: r.customer_id, issue_date: new Date().toISOString().slice(0, 10),
        due_date: due.toISOString().slice(0, 10), subtotal: r.subtotal, discount: r.discount,
        extra_charges: r.extra_charges, tax_rate: r.tax_rate, tax_amount: r.tax_amount,
        total_amount: r.total_amount, created_by: user.id,
      })
      if (e) throw e
      toast.success('Invoice generated'); reload()
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const invoiceObject = () => ({
    ...invoice, rental: r, customer: r.customer, payments,
  })

  const downloadInvoice = () => {
    if (!invoice) return toast.error('Generate the invoice first')
    downloadPdf(buildInvoicePdf(invoiceObject(), settings), `${invoice.number}.pdf`)
  }

  const emailInvoice = async () => {
    if (!invoice) return toast.error('Generate the invoice first')
    if (!r.customer?.email) return toast.error('Customer has no email address')
    setBusy('email')
    try {
      await sendMail({
        to: r.customer.email,
        subject: `Invoice ${invoice.number} — ${settings.company_name}`,
        html: emailWrap(settings, `Invoice ${invoice.number}`,
          `<p>Hi ${r.customer.full_name},</p>
           <p>Please find attached your invoice for the hire of <b>${r.car?.make} ${r.car?.model}</b> (${r.car?.plate_number}).</p>
           <p><b>Total:</b> ${fm(invoice.total_amount, currency)}<br/>
              <b>Paid:</b> ${fm(paid, currency)}<br/>
              <b>Balance:</b> ${fm(num(invoice.total_amount) - paid, currency)}</p>
           <p>Due date: <b>${fmtDate(invoice.due_date)}</b></p>`),
        doc: buildInvoicePdf(invoiceObject(), settings),
        filename: `${invoice.number}.pdf`,
        replyTo: settings.email,
      })
      toast.success(`Invoice emailed to ${r.customer.email}`)
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const emailReminder = async () => {
    if (!r.customer?.email) return toast.error('Customer has no email address')
    setBusy('remind')
    try {
      await sendMail({
        to: r.customer.email,
        subject: `Return reminder — ${r.reference}`,
        html: emailWrap(settings, 'Your car return date',
          `<p>Hi ${r.customer.full_name},</p>
           <p>Your hire <b>${r.reference}</b> for <b>${r.car?.make} ${r.car?.model}</b> (${r.car?.plate_number})
           is scheduled to end on <b>${fmtDateTime(r.end_at)}</b>.</p>
           <p>Please return the vehicle on time. Outstanding balance: <b>${fm(balance, currency)}</b>.</p>`),
        replyTo: settings.email,
      })
      toast.success('Reminder sent')
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const downloadAgreement = () => downloadPdf(buildRentalPdf(r, settings, payments), `${r.reference}.pdf`)

  return (
    <>
      <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Back
      </button>

      <PageHeader title={r.reference} subtitle={`${r.customer?.full_name} · ${r.car?.make} ${r.car?.model} (${r.car?.plate_number})`}
        actions={<>
          <Button variant="outline" onClick={() => setEdit(true)}><Pencil size={15} /> Edit</Button>
          <Button variant="outline" onClick={downloadAgreement}><FileDown size={15} /> Agreement</Button>
          {r.status === 'reserved' && <Button variant="success" onClick={checkOut}><LogOut size={15} /> Check out</Button>}
          {r.status === 'active' && <Button onClick={() => setCheckIn(true)}><LogIn size={15} /> Check in</Button>}
          {!['cancelled', 'returned'].includes(r.status) && <Button variant="ghost" className="text-red-600" onClick={cancel}><XCircle size={15} /> Cancel</Button>}
        </>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Hire total" value={money(r.total_amount)} sub={`${r.days} day(s) × ${money(r.daily_rate)}`} />
        <StatCard label="Paid" value={money(paid)} tone="green" sub={`${payments.length} payment(s)`} />
        <StatCard label="Balance" value={money(balance)} tone={balance > 0 ? 'red' : 'green'} sub={balance > 0 ? 'Outstanding' : 'Fully paid'} />
        <StatCard label="Status" value={<Badge color={st?.color}>{st?.label}</Badge>} sub={`Deposit ${money(r.deposit)}`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Hire details" />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <Info label="Pick-up" value={fmtDateTime(r.start_at)} sub={r.pickup_location} />
            <Info label="Scheduled return" value={fmtDateTime(r.end_at)} sub={r.return_location} />
            <Info label="Checked out" value={r.checked_out_at ? fmtDateTime(r.checked_out_at) : 'Not yet'} />
            <Info label="Checked in" value={r.checked_in_at ? fmtDateTime(r.checked_in_at) : 'Not yet'} sub={r.actual_return_at ? `Actual return ${fmtDateTime(r.actual_return_at)}` : ''} />
            <Info label="Odometer out / in" value={`${r.start_odometer ?? '—'} / ${r.end_odometer ?? '—'}`} />
            <Info label="Customer" value={r.customer?.full_name} sub={`${r.customer?.phone || ''} ${r.customer?.email || ''}`} />
            <Info label="Subtotal" value={money(r.subtotal)} />
            <Info label="Discount / extras" value={`${money(r.discount)} / ${money(r.extra_charges)}`} />
            <Info label={`Tax (${r.tax_rate}%)`} value={money(r.tax_amount)} />
            <Info label="Notes" value={r.notes || '—'} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Billing" />
          <div className="space-y-2 p-4">
            {!invoice ? (
              <Button className="w-full" loading={busy === 'inv'} onClick={makeInvoice}><Receipt size={16} /> Generate invoice</Button>
            ) : (
              <>
                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <Link to="/invoices" className="link font-bold">{invoice.number}</Link>
                    <Badge color={{ open: 'red', partial: 'amber', paid: 'green', closed: 'slate' }[invoice.status]}>{invoice.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Issued {fmtDate(invoice.issue_date)} · Due {fmtDate(invoice.due_date)}</p>
                </div>
                <Button className="w-full" variant="outline" onClick={downloadInvoice}><FileDown size={16} /> Download PDF</Button>
                <Button className="w-full" variant="outline" loading={busy === 'email'} onClick={emailInvoice}><Mail size={16} /> Email invoice</Button>
              </>
            )}
            <Button className="w-full" variant="secondary" onClick={() => setPay(true)}><Plus size={16} /> Record payment</Button>
            <Button className="w-full" variant="ghost" loading={busy === 'remind'} onClick={emailReminder}><BellRing size={16} /> Send return reminder</Button>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Payments" subtitle="Tracked until the hire is fully paid"
          action={<Button size="sm" onClick={() => setPay(true)}><Plus size={14} /> Add</Button>} />
        {payments.length === 0 ? <EmptyState title="No payments yet" message="Record the deposit or first payment." /> : (
          <Table head={['Date', 'Method', 'Reference', 'Note', 'Amount']}>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="td">{fmtDateTime(p.paid_at)}</td>
                <td className="td capitalize">{PAYMENT_METHODS.find((m) => m.value === p.method)?.label || p.method}</td>
                <td className="td">{p.reference || '—'}</td>
                <td className="td">{p.note || '—'}</td>
                <td className="td font-semibold text-emerald-700">{money(p.amount)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {pay && <PaymentForm open rental={r} balance={balance} onClose={() => setPay(false)} onSaved={reload} />}
      {checkIn && <CheckInModal open rental={r} onClose={() => setCheckIn(false)} onSaved={reload} />}
      {edit && <RentalForm open rental={r} cars={data.cars} customers={data.customers} onClose={() => setEdit(false)} onSaved={reload} />}
    </>
  )
}

function Info({ label, value, sub }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-semibold text-slate-800">{value || '—'}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  )
}