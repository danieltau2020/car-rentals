import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Field, ErrorNote } from '../../components/ui'
import AuthShell from '../../components/AuthShell'

export default function ForgotPassword() {
  const { sendResetCode } = useAuth()
  const [err, setErr] = useState('')
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()

  const onSubmit = async ({ email }) => {
    setErr('')
    try {
      await sendResetCode(email)
      toast.success('Reset code sent')
      navigate(`/reset-password?email=${encodeURIComponent(email)}`)
    } catch (e) { setErr(e.message) }
  }

  return (
    <AuthShell title="Forgot password" subtitle="We'll email you a 6-digit code to reset your password.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <ErrorNote>{err}</ErrorNote>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" placeholder="you@company.com" {...register('email', { required: 'Email is required' })} />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>Send reset code</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Remembered it? <Link to="/signin" className="link font-semibold">Sign in</Link>
      </p>
    </AuthShell>
  )
}