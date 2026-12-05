import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { CATEGORIES, TRANSMISSIONS, FUEL_TYPES, CAR_STATUSES } from '../lib/constants'
import { Button, Input, Select, Textarea, Field, Modal } from './ui'
import ImageUpload from './ImageUpload'

export default function CarForm({ open, onClose, car, onSaved }) {
  const [image, setImage] = useState(car?.image_url || '')
  const [busy, setBusy] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: car || {
      make: '', model: '', year: new Date().getFullYear(), plate_number: '', category: 'Sedan',
      color: '', transmission: 'Automatic', fuel_type: 'Petrol', seats: 5, daily_rate: '',
      description: '', status: 'available', odometer: 0, registration_number: '',
      registration_expiry: '', insurance_expiry: '', next_service_date: '', service_notes: '',
    },
  })

  const submit = async (values) => {
    setBusy(true)
    try {
      const payload = {
        ...values,
        image_url: image || null,
        year: Number(values.year) || null,
        seats: Number(values.seats) || 5,
        odometer: Number(values.odometer) || 0,
        daily_rate: Number(values.daily_rate) || 0,
        registration_expiry: values.registration_expiry || null,
        insurance_expiry: values.insurance_expiry || null,
        next_service_date: values.next_service_date || null,
        updated_at: new Date().toISOString(),
      }
      const q = car?.id
        ? supabase.from('cars').update(payload).eq('id', car.id)
        : supabase.from('cars').insert(payload)
      const { error } = await q
      if (error) throw error
      toast.success(car?.id ? 'Vehicle updated' : 'Vehicle added to fleet')
      onSaved?.(); onClose()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title={car?.id ? 'Edit vehicle' : 'Add vehicle'}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5">
        <Field label="Car photo"><ImageUpload value={image} onChange={setImage} /></Field>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Make" error={errors.make?.message}><Input {...register('make', { required: 'Required' })} placeholder="Toyota" /></Field>
          <Field label="Model" error={errors.model?.message}><Input {...register('model', { required: 'Required' })} placeholder="Corolla" /></Field>
          <Field label="Year"><Input type="number" {...register('year')} /></Field>
          <Field label="Plate number" error={errors.plate_number?.message}><Input {...register('plate_number', { required: 'Required' })} placeholder="ABC-1234" /></Field>
          <Field label="Category"><Select {...register('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Colour"><Input {...register('color')} /></Field>
          <Field label="Transmission"><Select {...register('transmission')}>{TRANSMISSIONS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Fuel"><Select {...register('fuel_type')}>{FUEL_TYPES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Seats"><Input type="number" {...register('seats')} /></Field>
          <Field label="Daily hire rate" error={errors.daily_rate?.message}>
            <Input type="number" step="0.01" {...register('daily_rate', { required: 'Required' })} />
          </Field>
          <Field label="Odometer (km)"><Input type="number" {...register('odometer')} /></Field>
          <Field label="Service status" hint={car?.status === 'rented' ? 'Managed automatically while on hire' : ''}>
            <Select {...register('status')} disabled={car?.status === 'rented'}>
              {CAR_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </Field>
        </div>

        <Field label="Brief description"><Textarea {...register('description')} placeholder="Air-conditioned, Bluetooth, great fuel economy…" /></Field>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="mb-3 text-sm font-bold text-slate-700">Registration & compliance</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Registration no."><Input {...register('registration_number')} /></Field>
            <Field label="Registration expiry"><Input type="date" {...register('registration_expiry')} /></Field>
            <Field label="Insurance expiry"><Input type="date" {...register('insurance_expiry')} /></Field>
            <Field label="Next service"><Input type="date" {...register('next_service_date')} /></Field>
          </div>
          <Field label="Service / downtime notes" className="mt-4"><Textarea {...register('service_notes')} /></Field>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{car?.id ? 'Save changes' : 'Add vehicle'}</Button>
        </div>
      </form>
    </Modal>
  )
}