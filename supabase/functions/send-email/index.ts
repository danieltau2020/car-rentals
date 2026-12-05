import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'
import { corsHeaders, sendEmail } from '../_shared/email.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    if (!token) return json({ error: 'Missing auth token' }, 401)

    const userClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data: userData, error: userErr } = await userClient.auth.getUser(token)
    if (userErr || !userData?.user) return json({ error: 'Invalid session' }, 401)

    const admin = createClient(url, service)
    const { data: profile } = await admin.from('profiles').select('role').eq('id', userData.user.id).single()
    if (!profile || !['admin', 'staff'].includes(profile.role)) return json({ error: 'Not authorised' }, 403)

    const { to, subject, html, filename, pdfBase64, replyTo } = await req.json()
    if (!to || !subject) return json({ error: 'to and subject are required' }, 400)

    const attachments = pdfBase64 && filename ? [{ filename, content: pdfBase64 }] : undefined
    const result = await sendEmail({ to, subject, html: html ?? '', attachments, replyTo })
    return json({ ok: true, id: result?.id })
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500)
  }
})