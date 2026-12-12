import { useEffect, useState } from 'react';
import { getKycList, reviewError, type Queue } from '../../services/kycService';
import { KycMasterList } from './components/KycMasterList';
import { KycDetailPane } from './components/KycDetailPane';
import { Button } from '@/shared/ui/Button';

export default function KycVerification() {
  const [queue,setQueue]=useState<Queue|null>(null);
  const [page,setPage]=useState(1);
  const [selectedId,setSelectedId]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{const controller=new AbortController();setQueue(null);setSelectedId(null);setError('');getKycList(page,controller.signal).then(q=>{if(!controller.signal.aborted)setQueue(q);}).catch(e=>{if(!controller.signal.aborted)setError(reviewError(e));});return()=>controller.abort();},[page,attempt]);
  const selected=queue?.data.find(x=>x.user_id===selectedId);
  return <main className="p-4 md:p-6 text-gray-900 space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Manual KYC review</h1><p className="text-sm text-gray-600">Review submitted Aadhaar, PAN and bank documents. No DigiLocker session is required for this screen.</p></div><Button variant="secondary" disabled={busy} onClick={()=>{setQueue(null);setSelectedId(null);setError('');setAttempt(n=>n+1);}}>Refresh queue</Button></header>
    {error && <p role="alert" className="bg-red-50 border rounded p-3 text-red-800">{error}</p>}
    {!queue && !error && <p role="status">Loading applications…</p>}
    {queue && <div className="flex flex-col lg:flex-row items-start gap-4"><KycMasterList queue={queue} selectedId={selectedId} select={setSelectedId} changePage={setPage} busy={busy}/>{selected ? <KycDetailPane key={selected.user_id} selected={selected} busyChange={setBusy}/> : <section className="flex-1 bg-white border rounded-lg p-6">Select a submitted application to review its documents.</section>}</div>}
  </main>;
}
