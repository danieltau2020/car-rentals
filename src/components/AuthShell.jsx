import { useSettings } from '../context/SettingsContext'

export default function AuthShell({ title, subtitle, children }) {
  const { settings } = useSettings()
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <div className="relative hidden w-1/2 flex-col justify-between bg-slate-900 p-10 text-white lg:flex">
        <div className="flex items-center gap-2 text-lg font-bold"><span className="text-2xl">🚗</span> {settings.company_name}</div>
        <div>
          <h2 className="text-3xl font-extrabold leading-tight">Run your car rental<br />business end-to-end.</h2>
          <ul className="mt-6 space-y-2 text-sm text-slate-300">
            <li>• Fleet, photos, rates & availability</li>
            <li>• Check-out / check-in with overdue alerts</li>
            <li>• Automatic return-reminder emails</li>
            <li>• PDF quotations, invoices & payment tracking</li>
            <li>• Registration & insurance renewal tracking</li>
          </ul>
        </div>
        <p className="text-xs text-slate-500">{settings.tagline}</p>
      </div>
      <div className="flex flex-1 items-center justify-center bg-slate-50 p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="text-2xl">🚗</span>
            <span className="font-bold">{settings.company_name}</span>
          </div>
          <div className="card p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
            {subtitle && <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>}
            {!subtitle && <div className="mb-6" />}
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.6 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-2.8-.4-4.1H24v7.8h12.5c-.3 2.1-1.6 5.2-4.7 7.3l7.6 5.9c4.5-4.2 6.7-10.3 6.7-16.9z" />
      <path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.4-5.5l-7.6-5.9c-2 1.4-4.7 2.4-7.8 2.4-6.4 0-11.7-3.7-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}