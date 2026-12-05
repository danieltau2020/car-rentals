import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Field, ErrorNote } from '../../components/ui'
import AuthShell from '../../components/AuthShell'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const { verifyOtp, updatePassword, sendResetCode, session } = useAuth()
  const [verified, setVerified] = useState(false)
  const [err, setErr] = useState('')
  const [email, setEmail] = useState(params.get('email') || '')
  const navigate = useNavigate()
  const codeForm = useForm()
  const passForm = useForm()

  useEffect(() => { if (session) setVerified(true) }, [session])

  const verify = async ({ token }) => {
    setErr('')
    try {
      await verifyOtp({ email, token, type: 'recovery' })
      setVerified(true)
      toast.success('Code accepted — set a new password')
    } catch (e) { setErr(e.message) }
  }

  const save = async ({ password }) => {
    setErr('')
    try {
      await updatePassword(password)
      toast.success('Password updated')
      navigate('/', { replace: true })
    } catch (e) { setErr(e.message) }
  }

  return (
    <AuthShell title="Reset password" subtitle={verified ? 'Choose a new password for your account.' : 'Enter the 6-digit code from your email.'}>
      <ErrorNote>{err}</ErrorNote>
      <div className="mt-4" />
      {!verified ? (
        <form onSubmit={codeForm.handleSubmit(verify)} className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Reset code" error={codeForm.formState.errors.token?.message}>
            <Input inputMode="numeric" maxLength={8} placeholder="12345678" className="tracking-[0.3em]"
            {...codeForm.register('token', { required: 'Code is required', minLength: { value: 8, message: '8 digits' } })} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={codeForm.formState.isSubmitting}>Verify code</Button>
          <button type="button" className="link w-full text-center text-sm"
            onClick={async () => { try { await sendResetCode(email); toast.success('Code re-sent') } catch (e) { toast.error(e.message) } }}>
            Resend code
          </button>
        </form>
      ) : (
        <form onSubmit={passForm.handleSubmit(save)} className="space-y-4">
          <Field label="New password" error={passForm.formState.errors.password?.message}>
            <Input type="password" {...passForm.register('password', { required: true, minLength: { value: 8, message: 'At least 8 characters' } })} />
          </Field>
          <Field label="Confirm password" error={passForm.formState.errors.confirm?.message}>
            <Input type="password" {...passForm.register('confirm', { validate: (v) => v === passForm.watch('password') || 'Passwords do not match' })} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={passForm.formState.isSubmitting}>Update password</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-slate-500"><Link to="/signin" className="link">Back to sign in</Link></p>
    </AuthShell>
  )
}