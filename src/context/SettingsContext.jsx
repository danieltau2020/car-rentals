import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { DEFAULT_SETTINGS } from '../lib/constants'
import { money as fmtMoney } from '../lib/format'
import { useAuth } from './AuthContext'

const SettingsContext = createContext(null)
export const useSettings = () => useContext(SettingsContext)

export function SettingsProvider({ children }) {
  const { user } = useAuth()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const { data } = await supabase.from('settings').select('*').eq('id', 1).maybeSingle()
    if (data) setSettings({ ...DEFAULT_SETTINGS, ...data })
    setLoading(false)
  }, [])

  useEffect(() => {
    if (user) load()
    else { setSettings(DEFAULT_SETTINGS); setLoading(false) }
  }, [user, load])

  return (
    <SettingsContext.Provider value={{
      settings, loading, refresh: load,
      money: (v) => fmtMoney(v, settings.currency || 'USD'),
      currency: settings.currency || 'USD',
    }}>
      {children}
    </SettingsContext.Provider>
  )
}