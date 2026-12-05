import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { computeTotals, hireDays, toLocalInput, toISO, money } from '../lib/format'
import { Button, Input, Select, Textarea, Field, Modal } from './ui'

export default function QuotationForm({ open, onClose, cars = [], customers = [], quote, onSaved }) {
  const { user } = useAuth()
  const { settings, currency } = useSettings()
  const [busy, setBusy] = useState(false)

  const d = quote || {
    customer_id: '', car_id: '',
    start_at: toLocalInput(new Date()), end_at: toLocalInput(new Date(Date.now() + 3 * 86400000)),
    daily_rate: '', discount: 0, extra_charges: 0, tax_rate: settings.tax_rate ?? 0,
    valid_until: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), notes: '', status: 'draft',
  }

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    defaultValues: { ...d, start_at: toLocalInput(d.start_at), end_at: toLocalInput(d.end_at) },
  })
  const v = watch()
  const days = hireDays(v.start_at, v.end_at)
  const totals = useMemo(() => computeTotals({
    days, daily_rate: v.daily_rate, discount: v.discount, extra_charges: v.extra_charges, tax_rate: v.tax_rate,
  }), [days, v.daily_rate, v.discount, v.extra_charges, v.tax_rate])

  const submit = async (values) => {
    setBusy(true)
    try {
      const payload = {
        customer_id: values.customer_id || null, car_id: values.car_id || null,
        start_at: toISO(values.start_at), end_at: toISO(values.end_at), days,
        daily_rate: Number(values.daily_rate) || 0, discount: Number(values.discount) || 0,
        extra_charges: Number(values.extra_charges) || 0, tax_rate: Number(values.tax_rate) || 0,
        subtotal: totals.subtotal, tax_amount: totals.tax_amount, total_amount: totals.total_amount,
        valid_until: values.valid_until || null, notes: values.notes, status: values.status,
      }
      const { error } = quote?.id
        ? await supabase.from('quotations').update(payload).eq('id', quote.id)
        : await supabase.from('quotations').insert({ ...payload, created_by: user.id })
      if (error) throw error
      toast.success(quote?.id ? 'Quotation updated' : 'Quotation created')
      onSaved?.(); onClose()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title={quote?.id ? `Edit ${quote.number}` : 'New quotation'}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer" error={errors.customer_id?.message}>
            <Select {...register('customer_id', { required: 'Select a customer' })}>
              <option value="">Select…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
            </Select>
          </Field>
          <Field label="Vehicle">
            <Select {...register('car_id', {
              onChange: (e) => { const c = cars.find((x) => x.id === e.target.value); if (c) setValue('daily_rate', c.daily_rate) },
            })}>
              <option value="">Any / to be decided</option>
              {cars.map((c) => <option key={c.id} value={c.id}>{c.make} {c.model} · {c.plate_number}</option>)}
            </Select>
          </Field>
          <Field label="From"><Input type="datetime-local" {...register('start_at')} /></Field>
          <Field label="To"><Input type="datetime-local" {...register('end_at')} /></Field>
          <Field label="Valid until"><Input type="date" {...register('valid_until')} /></Field>
          <Field label="Status">
            <Select {...register('status')}>
              {['draft', 'sent', 'accepted', 'declined', 'expired'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Daily rate"><Input type="number" step="0.01" {...register('daily_rate')} /></Field>
          <Field label="Discount"><Input type="number" step="0.01" {...register('discount')} /></Field>
          <Field label="Extras"><Input type="number" step="0.01" {...register('extra_charges')} /></Field>
          <Field label="Tax %"><Input type="number" step="0.01" {...register('tax_rate')} /></Field>
        </div>

        <Field label="Notes / terms"><Textarea {...register('notes')} /></Field>

        <div className="rounded-lg bg-slate-900 p-4 text-sm text-white">
          <div className="flex flex-wrap justify-between gap-2">
            <span>{days} day(s)</span>
            <span>Subtotal {money(totals.subtotal, currency)}</span>
            <span className="text-lg font-bold">Total {money(totals.total_amount, currency)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Save quotation</Button>
        </div>
      </form>
    </Modal>
  )
}