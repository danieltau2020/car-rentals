# 🚗 Car Rentals Management

React + Vite + Supabase, deployed on Netlify.

## Features
- Email signup with **6-digit verification code**, **Google OAuth**, forgot/reset password
- Fleet with photos, model, description, daily hire rate
- Check-out / check-in, availability, double-booking protection
- Automatic **return reminder emails** + overdue notices (hourly cron)
- Registration / insurance renewal tracking with expiry alerts
- In-service vs maintenance vs out-of-service isolation
- Dashboard: revenue, utilisation, overdue, outstanding, compliance
- **PDF quotations & invoices**, emailed to customers
- Payments per hire until fully paid; open / partial / paid / closed invoices
- Revenue per car reports + CSV export
- Fully responsive (mobile drawer nav, scrollable tables)

## 1. Local setup
```bash
npm install
cp .env.example .env      # add your Supabase URL + anon key
npm run dev