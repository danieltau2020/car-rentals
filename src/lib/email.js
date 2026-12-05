import { supabase } from './supabase'
import { pdfBase64 } from './pdf'

export async function sendMail({ to, subject, html, doc, filename, replyTo }) {
  const body = { to, subject, html, replyTo }
  if (doc && filename) {
    body.pdfBase64 = pdfBase64(doc)
    body.filename = filename
  }
  const { data, error } = await supabase.functions.invoke('send-email', { body })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* noop */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export const emailWrap = (s, title, inner) => `
  <div style="font-family:Inter,Arial,sans-serif;background:#f4f6fb;padding:24px">
    <div style="max-width:620px;margin:auto;background:#fff;border-radius:14px;border:1px solid #e6e9f2;overflow:hidden">
      <div style="background:#1d55f5;color:#fff;padding:18px 24px;font-weight:700">${s.company_name || ''}</div>
      <div style="padding:24px;color:#1f2937;font-size:15px;line-height:1.6">
        <h2 style="margin:0 0 12px;font-size:19px">${title}</h2>${inner}
      </div>
      <div style="padding:14px 24px;background:#f9fafb;color:#6b7280;font-size:12px">
        ${s.address || ''} · ${s.phone || ''} · ${s.email || ''}
      </div>
    </div>
  </div>`