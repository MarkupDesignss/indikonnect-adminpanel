import type { Queue } from '../../../services/kycService';
import { Button } from '@/shared/ui/Button';

type Props = { queue: Queue; selectedId: number | null; select: (id: number) => void; changePage: (page: number) => void; busy: boolean };
export function KycMasterList({queue, selectedId, select, changePage, busy}: Props) {
  return <aside className="w-full lg:w-80 shrink-0 bg-white border rounded-lg overflow-hidden">
    <header className="p-4 border-b"><h2 className="font-semibold text-lg">Submitted applications</h2><p className="text-sm text-gray-600">{queue.total} in backend queue</p></header>
    <div className="max-h-[65vh] overflow-auto">
      {queue.data.length === 0 && <p className="p-4 text-sm text-gray-600">No applications on this page.</p>}
      {queue.data.map(item => <button type="button" key={item.user_id} disabled={busy} aria-pressed={selectedId === item.user_id} onClick={() => select(item.user_id)} className={`block text-left w-full border-b p-4 disabled:opacity-60 ${selectedId === item.user_id ? 'bg-blue-50 border-l-4 border-l-blue-600' : 'hover:bg-gray-50'}`}>
        <span className="block font-semibold">User #{item.user_id}</span><span className="block text-xs text-gray-600 mt-1">Submitted: {item.submitted_at}</span><span className="block text-xs text-gray-600">Review expiry: {item.expires_at ?? 'Not provided'}</span>
      </button>)}
    </div>
    <footer className="flex items-center justify-between gap-2 p-3 border-t"><Button variant="secondary" disabled={busy || queue.current_page <= 1} onClick={() => changePage(queue.current_page-1)}>Previous</Button><span className="text-xs">{queue.current_page}/{queue.last_page}</span><Button variant="secondary" disabled={busy || queue.current_page >= queue.last_page} onClick={() => changePage(queue.current_page+1)}>Next</Button></footer>
  </aside>;
}
