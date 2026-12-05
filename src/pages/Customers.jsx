import { useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Search, Pencil, Trash2, Users as UsersIcon } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/query'
import { fmtDate, daysUntil } from '../lib/format'
import { PageHeader, Button, Input, Card, Table, Badge, Spinner, EmptyState, Modal, ErrorNote } from '../components/ui'
import CustomerForm from '../components/CustomerForm'

export default function Customers() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const { data, loading, error, reload } = useQuery(async () => {
    const { data, error } = await supabase.from('customers').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return data
  }, [])

  const list = (data || []).filter((c) =>
    `${c.full_name} ${c.email || ''} ${c.phone || ''}`.toLowerCase().includes(q.toLowerCase()))

  const remove = async (c) => {
    const { error: e } = await supabase.from('customers').delete().eq('id', c.id)
    if (e) return toast.error('This customer has hire records and cannot be deleted.')
    toast.success('Customer deleted'); setConfirm(null); reload()
  }

  return (
    <>
      <PageHeader title="Customers" subtitle={`${data?.length || 0} hirers on file`}
        actions={<Button onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> New customer</Button>} />

      <Card className="mb-4 p-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <Input className="pl-9" placeholder="Search name, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Card>

      <Card>
        {loading ? <Spinner /> : error ? <div className="p-4"><ErrorNote>{error}</ErrorNote></div> : list.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No customers yet" message="Add a customer before creating a hire." />
        ) : (
          <Table head={['Name', 'Contact', 'Licence', 'Expiry', 'Address', '']}>
            {list.map((c) => {
              const d = daysUntil(c.license_expiry)
              return (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="td font-semibold">{c.full_name}</td>
                  <td className="td">
                    <div>{c.email || '—'}</div><div className="text-xs text-slate-400">{c.phone}</div>
                  </td>
                  <td className="td">{c.license_number || '—'}</td>
                  <td className="td">
                    {fmtDate(c.license_expiry)}{' '}
                    {d !== null && d <= 30 && <Badge color={d < 0 ? 'red' : 'amber'}>{d < 0 ? 'expired' : `${d}d`}</Badge>}
                  </td>
                  <td className="td max-w-[200px] truncate">{c.address || '—'}</td>
                  <td className="td">
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(c); setOpen(true) }}><Pencil size={14} /></Button>
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setConfirm(c)}><Trash2 size={14} /></Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>

      {open && <CustomerForm open={open} customer={editing} onClose={() => setOpen(false)} onSaved={reload} />}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} size="sm" title="Delete customer?"
        footer={<><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={() => remove(confirm)}>Delete</Button></>}>
        <p className="text-sm">Remove <b>{confirm?.full_name}</b> from your records?</p>
      </Modal>
    </>
  )
}