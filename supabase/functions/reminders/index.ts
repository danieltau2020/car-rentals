import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'
import { corsHeaders, sendEmail, layout } from '../_shared/email.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  const secret = Deno.env.get('CRON_SECRET')
  if (secret && req.headers.get('x-cron-secret') !== secret) return json({ error: 'Forbidden' }, 403)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const appUrl = Deno.env.get('APP_URL') ?? ''
  const sent: string[] = []
  const errors: string[] = []

  const { data: settings } = await admin.from('settings').select('*').eq('id', 1).single()
  const company = settings?.company_name ?? 'DriveEasy Car Rentals'
  const hours = settings?.reminder_hours ?? 24
  const regDays = settings?.registration_alert_days ?? 30
  const now = new Date()

  const already = async (ref: string, kind: string) => {
    const { data } = await admin.from('reminder_log').select('id').eq('ref_id', ref).eq('kind', kind).maybeSingle()
    return !!data
  }
  const log = (ref: string, kind: string, to: string) =>
    admin.from('reminder_log').insert({ ref_id: ref, kind, recipient: to })

  // ---- 1. Return / end-of-hire reminders + overdue ----
  const { data: rentals } = await admin
    .from('rentals')
    .select('id,reference,start_at,end_at,total_amount,customer:customers(full_name,email),car:cars(make,model,plate_number)')
    .eq('status', 'active')

  for (const r of rentals ?? []) {
    const email = (r as any).customer?.email
    if (!email) continue
    const end = new Date((r as any).end_at)
    const hrsLeft = (end.getTime() - now.getTime()) / 36e5
    const car = `${(r as any).car?.make ?? ''} ${(r as any).car?.model ?? ''} ($ {(r as any).car?.plate_number ?? ''})`
      .replace('$ ', '')
    let kind = ''
    let title = ''
    let body = ''

    if (hrsLeft < 0) {
      kind = `overdue:${now.toISOString().slice(0, 10)}`
      title = '⚠️ Overdue vehicle return'
      body = `<p>Hi ${(r as any).customer?.full_name},</p>
        <p>Our records show that hire <b>${(r as any).reference}</b> for <b>${car}</b> was due on
        <b>${end.toLocaleString()}</b> and has not been returned.</p>
        <p>Please return the vehicle or contact us immediately to extend your hire. Additional daily charges may apply.</p>`
    } else if (hrsLeft <= hours) {
      kind = `return_${hours}h`
      title = '⏰ Your car return is due soon'
      body = `<p>Hi ${(r as any).customer?.full_name},</p>
        <p>This is a friendly reminder that your hire <b>${(r as any).reference}</b> for <b>${car}</b> ends on
        <b>${end.toLocaleString()}</b> (about ${Math.max(1, Math.round(hrsLeft))} hour(s) from now).</p>
        <p>Please return the vehicle on time to avoid late charges. Need an extension? Just reply to this email.</p>`
    }
    if (!kind || (await already((r as any).id, kind))) continue

    try {
      await sendEmail({
        to: email,
        subject: `${title} — ${(r as any).reference}`,
        html: layout(title, body + `<p style="margin-top:18px">Thank you,<br/>${company}</p>`, company),
        replyTo: settings?.email,
      })
      await log((r as any).id, kind, email)
      sent.push(`${(r as any).reference}:${kind}`)
    } catch (e) { errors.push(String(e)) }
  }

  // ---- 2. Registration / insurance renewal alerts to admins ----
  const limit = new Date(now.getTime() + regDays * 864e5).toISOString().slice(0, 10)
  const { data: cars } = await admin.from('cars')
    .select('id,make,model,plate_number,registration_expiry,insurance_expiry')
    .or(`registration_expiry.lte.${limit},insurance_expiry.lte.${limit}`)

  const { data: staff } = await admin.from('profiles').select('email').in('role', ['admin', 'staff'])
  const staffEmails = (staff ?? []).map((s: any) => s.email).filter(Boolean)

  for (const c of cars ?? []) {
    for (const field of ['registration_expiry', 'insurance_expiry'] as const) {
      const date = (c as any)[field]
      if (!date || date > limit) continue
      const kind = `${field}:${date}`
      if (await already((c as any).id, kind) || staffEmails.length === 0) continue
      const label = field === 'registration_expiry' ? 'Vehicle registration' : 'Insurance'
      try {
        await sendEmail({
          to: staffEmails,
          subject: `🔧 ${label} renewal due — ${(c as any).plate_number}`,
          html: layout(`${label} renewal due`,
            `<p><b>${(c as any).make} ${(c as any).model}</b> (${(c as any).plate_number})</p>
             <p>${label} expires on <b>${date}</b>. Please renew to keep this vehicle in service.</p>
             ${appUrl ? `<p><a href="${appUrl}/fleet/${(c as any).id}">Open vehicle record →</a></p>` : ''}`, company),
        })
        await log((c as any).id, kind, staffEmails.join(','))
        sent.push(`${(c as any).plate_number}:${kind}`)
      } catch (e) { errors.push(String(e)) }
    }
  }

  return json({ ok: true, sent, errors })
})