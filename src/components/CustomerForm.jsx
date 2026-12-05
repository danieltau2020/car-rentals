import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Button, Input, Textarea, Field, Modal } from './ui'

export default function CustomerForm({ open, onClose, customer, onSaved }) {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: customer || { full_name: '', email: '', phone: '', address: '', id_number: '', license_number: '', license_expiry: '', notes: '' },
  })

  const submit = async (values) => {
    setBusy(true)
    try {
      const payload = { ...values, license_expiry: values.license_expiry || null }
      const { error } = customer?.id
        ? await supabase.from('customers').update(payload).eq('id', customer.id)
        : await supabase.from('customers').insert({ ...payload, created_by: user.id })
      if (error) throw error
      toast.success(customer?.id ? 'Customer updated' : 'Customer added')
      onSaved?.(); onClose()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title={customer?.id ? 'Edit customer' : 'New customer'}>
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" className="sm:col-span-2" error={errors.full_name?.message}>
          <Input {...register('full_name', { required: 'Required' })} />
        </Field>
        <Field label="Email"><Input type="email" {...register('email')} /></Field>
        <Field label="Phone"><Input {...register('phone')} /></Field>
        <Field label="Address" className="sm:col-span-2"><Input {...register('address')} /></Field>
        <Field label="ID / passport no."><Input {...register('id_number')} /></Field>
        <Field label="Driving licence no."><Input {...register('license_number')} /></Field>
        <Field label="Licence expiry"><Input type="date" {...register('license_expiry')} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea {...register('notes')} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Save customer</Button>
        </div>
      </form>
    </Modal>
  )
}