import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Car, Users, KeyRound, FileText, Receipt,
  CreditCard, BarChart3, Settings as SettingsIcon, Menu, X, LogOut, ChevronDown,
} from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/fleet', label: 'Fleet', icon: Car },
  { to: '/rentals', label: 'Hires / Check-in-out', icon: KeyRound },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/quotations', label: 'Quotations', icon: FileText },
  { to: '/invoices', label: 'Invoices', icon: Receipt },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const { profile, signOut } = useAuth()
  const { settings } = useSettings()
  const navigate = useNavigate()

  const initials = (profile?.full_name || profile?.email || 'U').slice(0, 2).toUpperCase()

  const SideNav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-4">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-lg">🚗</div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{settings.company_name}</p>
          <p className="truncate text-[11px] text-slate-400">Rental operations</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => clsx(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
              isActive ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
          >
            <Icon size={18} /> <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-800 p-3 text-[11px] text-slate-500">
        Signed in as <span className="text-slate-300">{profile?.role}</span>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:flex">
      {/* desktop sidebar */}
      <aside className="hidden w-64 shrink-0 bg-slate-900 lg:block">
        <div className="sticky top-0 h-screen">{SideNav}</div>
      </aside>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-slate-900">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 text-slate-400"><X size={20} /></button>
            {SideNav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
          <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <p className="truncate text-sm font-semibold text-slate-700 lg:hidden">{settings.company_name}</p>
          <div className="hidden flex-1 lg:block" />
          <div className="relative">
            <button onClick={() => setMenu((v) => !v)} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100">
              <div className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{initials}</div>
              <div className="hidden text-left sm:block">
                <p className="text-sm font-semibold leading-tight">{profile?.full_name || 'User'}</p>
                <p className="text-[11px] leading-tight text-slate-500">{profile?.email}</p>
              </div>
              <ChevronDown size={16} className="text-slate-400" />
            </button>
            {menu && (
              <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                <button onClick={() => { setMenu(false); navigate('/settings') }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-50">
                  <SettingsIcon size={16} /> Settings
                </button>
                <button onClick={async () => { await signOut(); navigate('/signin') }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6"><Outlet /></main>
        <footer className="px-6 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {settings.company_name}. All rights reserved.
        </footer>
      </div>
    </div>
  )
}