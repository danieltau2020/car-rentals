import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { Button, ErrorNote } from '../../components/ui'
import AuthShell from '../../components/AuthShell'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const email = params.get('email') || ''
  const { verifyOtp, resendCode } = useAuth()
  const [digits, setDigits] = useState(Array(8).fill(''))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const inputs = useRef([])
  const navigate = useNavigate()

  const setDigit = (i, v) => {
    const val = v.replace(/\D/g, '')
    if (!val && v !== '') return
    const next = [...digits]
    if (val.length > 1) {
      val.split('').slice(0, 6).forEach((c, k) => { next[k] = c })
      setDigits(next); inputs.current[Math.min(val.length, 5)]?.focus()
      return
    }
    next[i] = val
    setDigits(next)
    if (val && i < 5) inputs.current[i + 1]?.focus()
  }

  const submit = async (e) => {
    e?.preventDefault()
    const token = digits.join('')
    if (token.length !== 8) return setErr('Enter the 8-digit code from your email')
    setBusy(true); setErr('')
    try {
      await verifyOtp({ email, token, type: 'signup' })
      toast.success('Email verified — welcome!')
      navigate('/', { replace: true })
    } catch (e2) { setErr(e2.message) } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Verify your email" subtitle={`Enter the 8-digit code we sent to ${email || 'your email'}.`}>
      <form onSubmit={submit} className="space-y-5">
        <ErrorNote>{err}</ErrorNote>
          <div className="flex justify-center gap-1.5 sm:gap-2" onPaste={(e) => { e.preventDefault(); setDigit(0, e.clipboardData.getData('text')) }}>
            {digits.map((d, i) => (
              <input
                key={i} ref={(el) => (inputs.current[i] = el)} value={d} inputMode="numeric" maxLength={1}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus() }}
                className="h-11 w-8 sm:h-12 sm:w-10 rounded-lg border border-slate-300 text-center text-lg sm:text-xl font-bold outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            ))}
          </div>
        <Button type="submit" className="w-full" size="lg" loading={busy}>Verify & continue</Button>
      </form>
      <div className="mt-5 flex items-center justify-between text-sm">
        <button className="link" onClick={async () => {
          try { await resendCode(email, 'signup'); toast.success('New code sent') } catch (e) { toast.error(e.message) }
        }}>Resend code</button>
        <Link to="/signin" className="link">Back to sign in</Link>
      </div>
    </AuthShell>
  )
}