import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { hireDays, computeTotals, toLocalInput, toISO, money } from '../lib/format'
import { Button, Input, Select, Textarea, Field, Modal } from './ui'

export default function RentalForm({ open, onClose, cars = [], customers = [], rental, preset, onSaved }) {
  const { user } = useAuth()
  const { settings, currency } = useSettings()
  const [busy, setBusy] = useState(false)

  const start = new Date()
  const end = new Date(Date.now() + 86400000)
  const defaults = rental || preset || {
    car_id: '', customer_id: '', start_at: toLocalInput(start), end_at: toLocalInput(end),
    daily_rate: '', discount: 0, extra_charges: 0, tax_rate: settings.tax_rate ?? 0,
    deposit: settings.default_deposit ?? 0, pickup_location: '', return_location: '',
    status: 'reserved', notes: '', start_odometer: '',
  }

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    defaultValues: {
      ...defaults,
      start_at: toLocalInput(defaults.start_at),
      end_at: toLocalInput(defaults.end_at),
    },
  })

  const v = watch()
  const totals = useMemo(() => {
    const days = hireDays(v.start_at, v.end_at)
    return { days, ...computeTotals({ days, daily_rate: v.daily_rate, discount: v.discount, extra_charges: v.extra_charges, tax_rate: v.tax_rate }) }
  }, [v.start_at, v.end_at, v.daily_rate, v.discount, v.extra_charges, v.tax_rate])

  const pickCar = (id) => {
    const car = cars.find((c) => c.id === id)
    setValue('daily_rate', car?.daily_rate ?? 0)
    if (car?.odometer != null) setValue('start_odometer', car.odometer)
  }

  const submit = async (values) => {
    setBusy(true)
    try {
      const payload = {
        car_id: values.car_id, customer_id: values.customer_id,
        start_at: toISO(values.start_at), end_at: toISO(values.end_at),
        daily_rate: Number(values.daily_rate) || 0, days: totals.days,
        subtotal: totals.subtotal, discount: Number(values.discount) || 0,
        extra_charges: Number(values.extra_charges) || 0,
        tax_rate: Number(values.tax_rate) || 0, tax_amount: totals.tax_amount,
        total_amount: totals.total_amount, deposit: Number(values.deposit) || 0,
        pickup_location: values.pickup_location, return_location: values.return_location,
        notes: values.notes, status: values.status,
        start_odometer: values.start_odometer ? Number(values.start_odometer) : null,
      }
      const { error } = rental?.id
        ? await supabase.from('rentals').update(payload).eq('id', rental.id)
        : await supabase.from('rentals').insert({ ...payload, created_by: user.id })
      if (error) throw error
      toast.success(rental?.id ? 'Hire updated' : 'Hire created')
      onSaved?.(); onClose()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  const bookable = cars.filter((c) => c.status === 'available' || c.id === rental?.car_id)

  return (
    <Modal open={open} onClose={onClose} size="lg" title={rental?.id ? `Edit hire ${rental.reference}` : 'New hire / booking'}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vehicle" error={errors.car_id?.message}>
            <Select {...register('car_id', { required: 'Select a car', onChange: (e) => pickCar(e.target.value) })}>
              <option value="">Select available car…</option>
              {bookable.map((c) => (
                <option key={c.id} value={c.id}>{c.make} {c.model} · {c.plate_number} · {money(c.daily_rate, currency)}/day</option>
              ))}
            </Select>
          </Field>
          <Field label="Customer" error={errors.customer_id?.message}>
            <Select {...register('customer_id', { required: 'Select a customer' })}>
              <option value="">Select customer…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
            </Select>
          </Field>
          <Field label="Pick-up date & time" error={errors.start_at?.message}>
            <Input type="datetime-local" {...register('start_at', { required: true })} />
          </Field>
          <Field label="Return date & time" error={errors.end_at?.message}>
            <Input type="datetime-local" {...register('end_at', { required: true })} />
          </Field>
          <Field label="Pick-up location"><Input {...register('pickup_location')} placeholder="Office / Airport" /></Field>
          <Field label="Return location"><Input {...register('return_location')} /></Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <Field label="Daily rate"><Input type="number" step="0.01" {...register('daily_rate')} /></Field>
          <Field label="Discount"><Input type="number" step="0.01" {...register('discount')} /></Field>
          <Field label="Extra charges"><Input type="number" step="0.01" {...register('extra_charges')} /></Field>
          <Field label="Tax %"><Input type="number" step="0.01" {...register('tax_rate')} /></Field>
          <Field label="Deposit"><Input type="number" step="0.01" {...register('deposit')} /></Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Start odometer"><Input type="number" {...register('start_odometer')} /></Field>
          <Field label="Booking status">
            <Select {...register('status')}>
              <option value="reserved">Reserved (not yet out)</option>
              <option value="active">Active (check out now)</option>
            </Select>
          </Field>
        </div>

        <Field label="Notes"><Textarea {...register('notes')} /></Field>

        <div className="rounded-lg bg-slate-900 p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>{totals.days} day(s) × {money(v.daily_rate, currency)}</span>
            <span>Subtotal {money(totals.subtotal, currency)}</span>
            <span>Tax {money(totals.tax_amount, currency)}</span>
            <span className="text-lg font-bold">Total {money(totals.total_amount, currency)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{rental?.id ? 'Save hire' : 'Create hire'}</Button>
        </div>
      </form>
    </Modal>
  )
}