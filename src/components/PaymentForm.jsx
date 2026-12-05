import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { PAYMENT_METHODS } from '../lib/constants'
import { toLocalInput, toISO, money } from '../lib/format'
import { Button, Input, Select, Textarea, Field, Modal } from './ui'

export default function PaymentForm({ open, onClose, rental, rentals = [], balance, onSaved }) {
  const { user } = useAuth()
  const { currency } = useSettings()
  const [busy, setBusy] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      rental_id: rental?.id || '', amount: balance ? Number(balance).toFixed(2) : '',
      method: 'cash', reference: '', note: '', paid_at: toLocalInput(new Date()),
    },
  })

  const submit = async (values) => {
    setBusy(true)
    try {
      const { error } = await supabase.from('payments').insert({
        rental_id: values.rental_id, amount: Number(values.amount),
        method: values.method, reference: values.reference, note: values.note,
        paid_at: toISO(values.paid_at), recorded_by: user.id,
      })
      if (error) throw error
      toast.success('Payment recorded')
      onSaved?.(); onClose()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Record payment">
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
        {!rental && (
          <Field label="Hire" className="sm:col-span-2" error={errors.rental_id?.message}>
            <Select {...register('rental_id', { required: 'Select a hire' })}>
              <option value="">Select hire…</option>
              {rentals.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reference} · {r.customer?.full_name} · {r.car?.plate_number}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {rental && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">
            <b>{rental.reference}</b> · {rental.customer?.full_name}
            <div className="mt-1 flex gap-4 text-xs text-slate-500">
              <span>Total {money(rental.total_amount, currency)}</span>
              <span>Balance <b className="text-red-600">{money(balance, currency)}</b></span>
            </div>
          </div>
        )}
        <Field label={`Amount (${currency})`} error={errors.amount?.message}>
          <Input type="number" step="0.01" {...register('amount', { required: 'Required', min: { value: 0.01, message: 'Must be > 0' } })} />
        </Field>
        <Field label="Method">
          <Select {...register('method')}>{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select>
        </Field>
        <Field label="Date & time"><Input type="datetime-local" {...register('paid_at')} /></Field>
        <Field label="Reference / receipt no."><Input {...register('reference')} /></Field>
        <Field label="Note" className="sm:col-span-2"><Textarea {...register('note')} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Save payment</Button>
        </div>
      </form>
    </Modal>
  )
}