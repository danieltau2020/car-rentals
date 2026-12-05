import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Field, ErrorNote } from '../../components/ui'
import AuthShell, { GoogleIcon } from '../../components/AuthShell'

export default function SignIn() {
  const { signIn, signInWithGoogle } = useAuth()
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()

  const onSubmit = async ({ email, password }) => {
    setErr('')
    try {
      await signIn({ email, password })
      toast.success('Welcome back!')
      navigate(location.state?.from || '/', { replace: true })
    } catch (e) {
      if (/confirm|verif/i.test(e.message)) {
        navigate(`/verify-email?email=${encodeURIComponent(email)}`)
        return
      }
      setErr(e.message)
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Manage your fleet, hires and payments.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <ErrorNote>{err}</ErrorNote>
        <Field label="Email" error={errors.email?.message}>
          <div className="relative">
            <Mail size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
            <Input type="email" autoComplete="email" placeholder="you@company.com" className="pl-9"
              {...register('email', { required: 'Email is required' })} />
          </div>
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <div className="relative">
            <Lock size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
            <Input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" className="pl-9 pr-10"
              {...register('password', { required: 'Password is required' })} />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-3 text-slate-400">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="link text-sm">Forgot password?</Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>Sign in</Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> OR <span className="h-px flex-1 bg-slate-200" />
      </div>

      <Button variant="outline" className="w-full" size="lg" onClick={() => signInWithGoogle().catch((e) => setErr(e.message))}>
        <GoogleIcon /> Continue with Google
      </Button>

      <p className="mt-6 text-center text-sm text-slate-500">
        No account? <Link to="/signup" className="link font-semibold">Create one</Link>
      </p>
    </AuthShell>
  )
}