import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Save, ShieldCheck, PlayCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { CURRENCIES } from '../lib/constants'
import { fmtDate } from '../lib/format'
import { PageHeader, Card, CardHeader, Button, Input, Select, Textarea, Field, Table, Badge, Spinner } from '../components/ui'
import ImageUpload from '../components/ImageUpload'

export default function Settings() {
  const { isAdmin, profile } = useAuth()
  const { settings, refresh } = useSettings()
  const [logo, setLogo] = useState(settings.logo_url || '')
  const [team, setTeam] = useState([])
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  const { register, handleSubmit, reset } = useForm({ defaultValues: settings })

  useEffect(() => { reset(settings); setLogo(settings.logo_url || '') }, [settings, reset])
  useEffect(() => { supabase.from('profiles').select('*').order('created_at').then(({ data }) => setTeam(data || [])) }, [])

  const save = async (values) => {
    setBusy(true)
    try {
      const payload = {
        ...values, id: 1, logo_url: logo || null,
        tax_rate: Number(values.tax_rate) || 0,
        default_deposit: Number(values.default_deposit) || 0,
        payment_terms_days: Number(values.payment_terms_days) || 7,
        reminder_hours: Number(values.reminder_hours) || 24,
        registration_alert_days: Number(values.registration_alert_days) || 30,
        updated_at: new Date().toISOString(),
      }
      const { error } = await supabase.from('settings').update(payload).eq('id', 1)
      if (error) throw error
      toast.success('Settings saved'); refresh()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  const changeRole = async (id, role) => {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', id)
    if (error) return toast.error(error.message)
    toast.success('Role updated')
    setTeam((t) => t.map((m) => (m.id === id ? { ...m, role } : m)))
  }

  const runReminders = async () => {
    setTesting(true)
    try {
      const { data, error } = await supabase.functions.invoke('reminders', { body: {} })
      if (error) throw error
      toast.success(`Reminder job ran · ${data?.sent?.length || 0} email(s) sent`)
    } catch (e) { toast.error(e.message) } finally { setTesting(false) }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Company details, currency, tax, reminders and team access." />

      <form onSubmit={handleSubmit(save)} className="space-y-5">
        <Card>
          <CardHeader title="Company profile" subtitle="Appears on every PDF and email" />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label="Company logo" className="sm:col-span-2"><ImageUpload value={logo} onChange={setLogo} folder="branding" /></Field>
            <Field label="Company name"><Input {...register('company_name')} disabled={!isAdmin} /></Field>
            <Field label="Tagline"><Input {...register('tagline')} disabled={!isAdmin} /></Field>
            <Field label="Email"><Input type="email" {...register('email')} disabled={!isAdmin} /></Field>
            <Field label="Phone"><Input {...register('phone')} disabled={!isAdmin} /></Field>
            <Field label="Address" className="sm:col-span-2"><Input {...register('address')} disabled={!isAdmin} /></Field>
            <Field label="Website"><Input {...register('website')} disabled={!isAdmin} /></Field>
            <Field label="Currency">
              <Select {...register('currency')} disabled={!isAdmin}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
            </Field>
            <Field label="Bank / payment details" className="sm:col-span-2"><Textarea {...register('bank_details')} disabled={!isAdmin} /></Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Billing & automation" />
          <div className="grid gap-4 p-4 sm:grid-cols-3">
            <Field label="Default tax %"><Input type="number" step="0.01" {...register('tax_rate')} disabled={!isAdmin} /></Field>
            <Field label="Default deposit"><Input type="number" step="0.01" {...register('default_deposit')} disabled={!isAdmin} /></Field>
            <Field label="Payment terms (days)"><Input type="number" {...register('payment_terms_days')} disabled={!isAdmin} /></Field>
            <Field label="Return reminder (hours before)"><Input type="number" {...register('reminder_hours')} disabled={!isAdmin} /></Field>
            <Field label="Registration alert (days before)"><Input type="number" {...register('registration_alert_days')} disabled={!isAdmin} /></Field>
            <Field label="Invoice prefix"><Input {...register('invoice_prefix')} disabled={!isAdmin} /></Field>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4">
            <Button type="button" variant="outline" loading={testing} onClick={runReminders}><PlayCircle size={16} /> Run reminder job now</Button>
            {isAdmin
              ? <Button type="submit" loading={busy}><Save size={16} /> Save settings</Button>
              : <p className="text-sm text-slate-500"><ShieldCheck size={14} className="mr-1 inline" />Only admins can edit settings.</p>}
          </div>
        </Card>
      </form>

      <Card className="mt-5">
        <CardHeader title="Team" subtitle="The first registered account becomes the administrator." />
        {team.length === 0 ? <Spinner /> : (
          <Table head={['Name', 'Email', 'Role', 'Joined']}>
            {team.map((m) => (
              <tr key={m.id}>
                <td className="td font-semibold">{m.full_name} {m.id === profile?.id && <Badge color="blue">you</Badge>}</td>
                <td className="td">{m.email}</td>
                <td className="td">
                  {isAdmin && m.id !== profile?.id ? (
                    <Select className="w-36" value={m.role} onChange={(e) => changeRole(m.id, e.target.value)}>
                      <option value="admin">admin</option><option value="staff">staff</option><option value="customer">customer</option>
                    </Select>
                  ) : <Badge color={m.role === 'admin' ? 'purple' : 'slate'}>{m.role}</Badge>}
                </td>
                <td className="td">{fmtDate(m.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  )
}