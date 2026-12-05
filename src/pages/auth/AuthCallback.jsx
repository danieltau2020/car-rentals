import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Spinner } from '../../components/ui'

export default function AuthCallback() {
  const navigate = useNavigate()
  useEffect(() => {
    let done = false
    const go = () => { if (!done) { done = true; navigate('/', { replace: true }) } }
    supabase.auth.getSession().then(({ data }) => { if (data.session) go() })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { if (s) go() })
    const t = setTimeout(() => navigate('/signin', { replace: true }), 8000)
    return () => { sub.subscription.unsubscribe(); clearTimeout(t) }
  }, [navigate])

  return <div className="grid min-h-screen place-items-center"><Spinner label="Completing sign-in…" /></div>
}