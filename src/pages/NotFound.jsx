import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="text-6xl">🚧</p>
        <h1 className="mt-4 text-2xl font-bold">Page not found</h1>
        <p className="mt-2 text-slate-500">The road you followed doesn’t exist.</p>
        <Link to="/"><Button className="mt-5">Back to dashboard</Button></Link>
      </div>
    </div>
  )
}