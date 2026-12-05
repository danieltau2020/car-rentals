import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Field, ErrorNote } from '../../components/ui'
import AuthShell, { GoogleIcon } from '../../components/AuthShell'

export default function SignUp() {
  const { signUp, signInWithGoogle } = useAuth()
  const [err, setErr] = useState('')
  const navigate = useNavigate()
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm()

  const onSubmit = async ({ fullName, email, password }) => {
    setErr('')
    try {
      await signUp({ fullName, email, password })
      toast.success('Verification code sent to your email')
      navigate(`/verify-email?email=${encodeURIComponent(email)}`)
    } catch (e) { setErr(e.message) }
  }

  return (
    <AuthShell title="Create your account" subtitle="We'll email you a 6-digit verification code.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <ErrorNote>{err}</ErrorNote>
        <Field label="Full name" error={errors.fullName?.message}>
          <Input placeholder="Jane Doe" {...register('fullName', { required: 'Your name is required' })} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" placeholder="you@company.com"
            {...register('email', { required: 'Email is required', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })} />
        </Field>
        <Field label="Password" error={errors.password?.message} hint="Minimum 8 characters">
          <Input type="password" placeholder="••••••••"
            {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'At least 8 characters' } })} />
        </Field>
        <Field label="Confirm password" error={errors.confirm?.message}>
          <Input type="password" placeholder="••••••••"
            {...register('confirm', { validate: (v) => v === watch('password') || 'Passwords do not match' })} />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>Create account</Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> OR <span className="h-px flex-1 bg-slate-200" />
      </div>
      <Button variant="outline" className="w-full" size="lg" onClick={() => signInWithGoogle().catch((e) => setErr(e.message))}>
        <GoogleIcon /> Sign up with Google
      </Button>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already registered? <Link to="/signin" className="link font-semibold">Sign in</Link>
      </p>
    </AuthShell>
  )
}