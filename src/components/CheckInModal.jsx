import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useSettings } from '../context/SettingsContext'
import { hireDays, computeTotals, toLocalInput, toISO, money, fmtDateTime } from '../lib/format'
import { Button, Input, Textarea, Field, Modal } from './ui'

export default function CheckInModal({ open, onClose, rental, onSaved }) {
  const { currency } = useSettings()
  const [busy, setBusy] = useState(false)
  const { register, handleSubmit, watch } = useForm({
    defaultValues: {
      actual_return_at: toLocalInput(new Date()),
      extra_charges: rental?.extra_charges || 0,
      end_odometer: rental?.end_odometer || '',
      notes: rental?.notes || '',
    },
  })
  const v = watch()
  if (!rental) return null

  const late = new Date(v.actual_return_at) > new Date(rental.end_at)
  const days = hireDays(rental.start_at, late ? v.actual_return_at : rental.end_at)
  const totals = computeTotals({
    days, daily_rate: rental.daily_rate, discount: rental.discount,
    extra_charges: v.extra_charges, tax_rate: rental.tax_rate,
  })

  const submit = async (values) => {
    setBusy(true)
    try {
      const { error } = await supabase.from('rentals').update({
        status: 'returned',
        actual_return_at: toISO(values.actual_return_at),
        checked_in_at: new Date().toISOString(),
        end_odometer: values.end_odometer ? Number(values.end_odometer) : null,
        extra_charges: Number(values.extra_charges) || 0,
        days, subtotal: totals.subtotal, tax_amount: totals.tax_amount, total_amount: totals.total_amount,
        notes: values.notes,
      }).eq('id', rental.id)
      if (error) throw error
      // keep any existing invoice in sync
      await supabase.from('invoices')
        .update({ subtotal: totals.subtotal, extra_charges: Number(values.extra_charges) || 0, tax_amount: totals.tax_amount, total_amount: totals.total_amount })
        .eq('rental_id', rental.id).neq('status', 'void')
      toast.success('Vehicle checked in and back in service')
      onSaved?.(); onClose()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Check in · ${rental.car?.make} ${rental.car?.model} (${rental.car?.plate_number})`}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4">
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          Scheduled return: <b>{fmtDateTime(rental.end_at)}</b>
          {late && <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">LATE — recalculated</span>}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Actual return date & time"><Input type="datetime-local" {...register('actual_return_at', { required: true })} /></Field>
          <Field label="Return odometer (km)"><Input type="number" {...register('end_odometer')} /></Field>
          <Field label="Extra charges (fuel, damage, late fee)"><Input type="number" step="0.01" {...register('extra_charges')} /></Field>
        </div>
        <Field label="Notes"><Textarea {...register('notes')} /></Field>
        <div className="rounded-lg bg-slate-900 p-4 text-sm text-white">
          <div className="flex flex-wrap justify-between gap-2">
            <span>{days} day(s) billed</span>
            <span>Tax {money(totals.tax_amount, currency)}</span>
            <span className="text-lg font-bold">New total {money(totals.total_amount, currency)}</span>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="success" loading={busy}>Confirm check-in</Button>
        </div>
      </form>
    </Modal>
  )
}