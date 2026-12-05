import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { money, fmtDate, fmtDateTime, num } from './format'

const BLUE = [29, 85, 245]
const GREY = [107, 114, 128]

function header(doc, s, title, number) {
  doc.setFillColor(...BLUE)
  doc.rect(0, 0, 210, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold').setFontSize(17)
  doc.text(s.company_name || 'Car Rentals', 14, 14)
  doc.setFont('helvetica', 'normal').setFontSize(9)
  doc.text(s.tagline || '', 14, 21)
  doc.setFont('helvetica', 'bold').setFontSize(15)
  doc.text(title, 196, 14, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(10)
  doc.text(number || '', 196, 21, { align: 'right' })
  doc.setTextColor(30, 41, 59)
}

function parties(doc, s, left, right, y = 40) {
  doc.setFontSize(9).setTextColor(...GREY)
  doc.text('FROM', 14, y)
  doc.text('BILL TO', 115, y)
  doc.setTextColor(30, 41, 59).setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text(s.company_name || '', 14, y + 6)
  doc.text(left?.name || '—', 115, y + 6)
  doc.setFont('helvetica', 'normal').setFontSize(9)
  doc.text([s.address || '', s.phone || '', s.email || ''].filter(Boolean), 14, y + 12)
  doc.text([left?.address, left?.phone, left?.email].filter(Boolean).map(String), 115, y + 12)
  doc.setFontSize(9)
  let ry = y
  right.forEach(([k, v]) => {
    doc.setTextColor(...GREY).text(k, 196, ry, { align: 'right' })
    doc.setTextColor(30, 41, 59).text(String(v), 196, ry + 5, { align: 'right' })
    ry += 11
  })
  return y + 34
}

function totalsTable(doc, rows, currency, startY) {
  autoTable(doc, {
    startY,
    margin: { left: 120, right: 14 },
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 2 },
    body: rows.map(([k, v, bold]) => [
      { content: k, styles: { textColor: bold ? [30, 41, 59] : GREY, fontStyle: bold ? 'bold' : 'normal' } },
      { content: v, styles: { halign: 'right', fontStyle: bold ? 'bold' : 'normal' } },
    ]),
  })
  return doc.lastAutoTable.finalY
}

function footer(doc, s, note) {
  const h = doc.internal.pageSize.getHeight()
  doc.setDrawColor(226, 232, 240).line(14, h - 26, 196, h - 26)
  doc.setFontSize(8).setTextColor(...GREY)
  if (note) doc.text(doc.splitTextToSize(note, 180), 14, h - 20)
  doc.text(`${s.company_name || ''} · ${s.email || ''} · ${s.phone || ''}`, 14, h - 10)
  doc.text('Thank you for your business.', 196, h - 10, { align: 'right' })
}

export function buildInvoicePdf(invoice, s) {
  const doc = new jsPDF()
  const cur = s.currency || 'USD'
  const r = invoice.rental || {}
  const car = r.car || {}
  const cust = invoice.customer || r.customer || {}
  header(doc, s, 'INVOICE', invoice.number)

  const y = parties(
    doc, s,
    { name: cust.full_name, address: cust.address, phone: cust.phone, email: cust.email },
    [['Issue date', fmtDate(invoice.issue_date)], ['Due date', fmtDate(invoice.due_date)], ['Hire ref', r.reference || '—']],
    40
  )

  autoTable(doc, {
    startY: y,
    head: [['Description', 'Days', 'Rate', 'Amount']],
    body: [[
      `${car.make || ''} ${car.model || ''} ${car.plate_number ? `(${car.plate_number})` : ''}\n` +
      `${fmtDateTime(r.start_at)} → ${fmtDateTime(r.actual_return_at || r.end_at)}`,
      String(r.days ?? 1), money(r.daily_rate, cur), money(invoice.subtotal, cur),
    ]],
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: BLUE, textColor: 255 },
    columnStyles: { 1: { halign: 'center', cellWidth: 18 }, 2: { halign: 'right', cellWidth: 28 }, 3: { halign: 'right', cellWidth: 30 } },
  })

  const rows = [['Subtotal', money(invoice.subtotal, cur)]]
  if (num(invoice.discount)) rows.push(['Discount', `- ${money(invoice.discount, cur)}`])
  if (num(invoice.extra_charges)) rows.push(['Extra charges', money(invoice.extra_charges, cur)])
  if (num(invoice.tax_amount)) rows.push([`Tax (${invoice.tax_rate}%)`, money(invoice.tax_amount, cur)])
  rows.push(['TOTAL', money(invoice.total_amount, cur), true])
  const paid = (invoice.payments || []).reduce((a, p) => a + num(p.amount), 0)
  if (paid) {
    rows.push(['Amount paid', `- ${money(paid, cur)}`])
    rows.push(['BALANCE DUE', money(num(invoice.total_amount) - paid, cur), true])
  }
  let endY = totalsTable(doc, rows, cur, doc.lastAutoTable.finalY + 6)

  if ((invoice.payments || []).length) {
    autoTable(doc, {
      startY: endY + 10,
      head: [['Payment date', 'Method', 'Reference', 'Amount']],
      body: invoice.payments.map((p) => [fmtDate(p.paid_at), (p.method || '').replace('_', ' '), p.reference || '—', money(p.amount, cur)]),
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [241, 245, 249], textColor: [71, 85, 105] },
      columnStyles: { 3: { halign: 'right' } },
    })
    endY = doc.lastAutoTable.finalY
  }

  const note = [s.bank_details, invoice.notes].filter(Boolean).join('\n')
  footer(doc, s, note || 'Payment is due by the date shown above.')
  return doc
}

export function buildQuotePdf(q, s) {
  const doc = new jsPDF()
  const cur = s.currency || 'USD'
  const car = q.car || {}
  const cust = q.customer || {}
  header(doc, s, 'QUOTATION', q.number)

  const y = parties(
    doc, s,
    { name: cust.full_name, address: cust.address, phone: cust.phone, email: cust.email },
    [['Date', fmtDate(q.created_at)], ['Valid until', fmtDate(q.valid_until)], ['Status', (q.status || '').toUpperCase()]],
    40
  )

  autoTable(doc, {
    startY: y,
    head: [['Vehicle / service', 'Days', 'Daily rate', 'Amount']],
    body: [[
      car.make ? `${car.make} ${car.model} ${car.plate_number ? `(${car.plate_number})` : ''}` : 'Car hire service',
      String(q.days ?? 1), money(q.daily_rate, cur), money(q.subtotal, cur),
    ]],
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: BLUE, textColor: 255 },
    columnStyles: { 1: { halign: 'center', cellWidth: 18 }, 2: { halign: 'right', cellWidth: 28 }, 3: { halign: 'right', cellWidth: 30 } },
  })

  const rows = [['Subtotal', money(q.subtotal, cur)]]
  if (num(q.discount)) rows.push(['Discount', `- ${money(q.discount, cur)}`])
  if (num(q.extra_charges)) rows.push(['Extra charges', money(q.extra_charges, cur)])
  if (num(q.tax_amount)) rows.push([`Tax (${q.tax_rate}%)`, money(q.tax_amount, cur)])
  rows.push(['TOTAL', money(q.total_amount, cur), true])
  totalsTable(doc, rows, cur, doc.lastAutoTable.finalY + 6)

  footer(doc, s, q.notes || 'This quotation is valid until the date shown. Prices include the vehicle and standard insurance.')
  return doc
}

export function buildRentalPdf(rental, s, payments = []) {
  const doc = new jsPDF()
  const cur = s.currency || 'USD'
  const car = rental.car || {}, cust = rental.customer || {}
  header(doc, s, 'HIRE AGREEMENT', rental.reference)
  const y = parties(
    doc, s,
    { name: cust.full_name, address: cust.address, phone: cust.phone, email: cust.email },
    [['Pick-up', fmtDateTime(rental.start_at)], ['Return', fmtDateTime(rental.end_at)], ['Status', (rental.status || '').toUpperCase()]],
    40
  )
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 9 },
    body: [
      ['Vehicle', `${car.make || ''} ${car.model || ''} (${car.plate_number || ''})`],
      ['Category / transmission', `${car.category || '—'} / ${car.transmission || '—'}`],
      ['Pick-up location', rental.pickup_location || '—'],
      ['Return location', rental.return_location || '—'],
      ['Days × rate', `${rental.days} × ${money(rental.daily_rate, cur)}`],
      ['Deposit', money(rental.deposit, cur)],
      ['Total', money(rental.total_amount, cur)],
      ['Paid', money(payments.reduce((a, p) => a + num(p.amount), 0), cur)],
    ],
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55, fillColor: [248, 250, 252] } },
  })
  footer(doc, s, rental.notes || 'The hirer is responsible for traffic fines and damage during the hire period.')
  return doc
}

export const downloadPdf = (doc, filename) => doc.save(filename)
export const pdfBase64 = (doc) => doc.output('datauristring').split(',')[1]