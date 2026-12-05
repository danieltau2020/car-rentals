export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export type Attachment = { filename: string; content: string }

export async function sendEmail(opts: {
  to: string | string[]
  subject: string
  html: string
  attachments?: Attachment[]
  replyTo?: string
}) {
  const key = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('EMAIL_FROM') ?? 'DriveEasy <onboarding@resend.dev>'
  if (!key) throw new Error('RESEND_API_KEY is not configured')

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: Array.isArray(opts.to) ? opts.to : [opts.to],
      subject: opts.subject,
      html: opts.html,
      reply_to: opts.replyTo,
      attachments: opts.attachments,
    }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.message ?? 'Email provider error')
  return data
}

export function layout(title: string, body: string, company = 'DriveEasy Car Rentals') {
  return `<div style="font-family:Inter,Arial,sans-serif;background:#f4f6fb;padding:24px">
    <div style="max-width:620px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e6e9f2">
      <div style="background:#1d55f5;color:#fff;padding:20px 24px;font-size:18px;font-weight:700">${company}</div>
      <div style="padding:24px;color:#1f2937;font-size:15px;line-height:1.6">
        <h2 style="margin:0 0 12px;font-size:19px">${title}</h2>${body}
      </div>
      <div style="padding:16px 24px;background:#f9fafb;color:#6b7280;font-size:12px">
        This is an automated message from ${company}.
      </div>
    </div></div>`
}