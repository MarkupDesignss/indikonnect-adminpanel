import { useEffect, useState } from 'react';
import { getKycList, reviewError, type Queue } from '../../services/kycService';
import { KycMasterList } from './components/KycMasterList';
import { KycDetailPane } from './components/KycDetailPane';
import { Button } from '@/shared/ui/Button';

export default function KycVerification() {
  const [queue,setQueue]=useState<Queue|null>(null);
  const [page,setPage]=useState(1);
  const [view,setView]=useState<'review'|'reconciliation'>('review');
  const [selectedId,setSelectedId]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{const controller=new AbortController();setQueue(null);setSelectedId(null);setError('');getKycList(page,controller.signal,view).then(q=>{if(!controller.signal.aborted)setQueue(q);}).catch(e=>{if(!controller.signal.aborted)setError(reviewError(e));});return()=>controller.abort();},[page,attempt,view]);
  const selected=view==='review' ? queue?.data.find(x=>x.user_id===selectedId) : undefined;
  return <main className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Distributor management / KYC</p><h1 className="mt-1 text-2xl md:text-3xl font-bold tracking-tight">Manual KYC verification</h1><p className="mt-2 text-sm text-slate-600">Review submitted documents and monitor registration eligibility.</p></div><Button variant="secondary" disabled={busy} onClick={()=>{setQueue(null);setSelectedId(null);setError('');setAttempt(n=>n+1);}}>Refresh queue</Button></header>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{[{label:view==='review'?'Submitted queue':'Reconciliation queue',value:queue?.total ?? '—',detail:'Applications returned by the server'},{label:'Required documents',value:3,detail:'Aadhaar, PAN and bank proof'},{label:'Review policy',value:'Manual',detail:'Authorized reviewer decisions'}].map(card=><div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-600">{card.label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p><p className="mt-1 text-xs text-slate-500">{card.detail}</p></div>)}</div>
    <nav aria-label="KYC queues" className="flex flex-wrap gap-2">{(['review','reconciliation'] as const).map(tab=><Button key={tab} variant="secondary" disabled={busy || view===tab} onClick={()=>{setQueue(null);setSelectedId(null);setPage(1);setError('');setView(tab);}}>{tab==='review'?'Submitted review':'Registered · KYC pending'}</Button>)}</nav>
    {view==='reconciliation' && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Read-only reconciliation. These accounts require authorized verification and registration reconciliation before login can be enabled. No document acceptance or access changes are made here.</p>}
    {error && <p role="alert" className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800">{error}</p>}
    {!queue && !error && <p role="status" className="bg-white border rounded-xl p-6">Loading applications…</p>}
    {queue && view==='reconciliation' && <section className="rounded-2xl border border-slate-200 bg-white p-4 overflow-auto"><h2 className="font-semibold">Registered applications requiring reconciliation ({queue.total})</h2><table className="mt-4 w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Applicant</th><th className="p-2">User ID</th><th className="p-2">KYC</th><th className="p-2">Application</th><th className="p-2">Submitted</th></tr></thead><tbody>{queue.data.map(item=><tr key={item.user_id} className="border-b"><td className="p-2">{item.full_name || 'Name unavailable'}</td><td className="p-2">{item.user_id}</td><td className="p-2">{item.kyc_status || 'Profile missing'}</td><td className="p-2">{item.application_status || 'Unknown'}</td><td className="p-2">{item.submitted_at || 'Not submitted'}</td></tr>)}</tbody></table>{!queue.data.length && <p className="p-4 text-slate-600">No matching cases.</p>}<footer className="mt-4 flex items-center justify-between"><Button variant="secondary" disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</Button><span>{queue.current_page}/{queue.last_page}</span><Button variant="secondary" disabled={page>=queue.last_page} onClick={()=>setPage(page+1)}>Next</Button></footer></section>}
    {queue && view==='review' && <div className="flex flex-col lg:flex-row items-start gap-4"><KycMasterList queue={queue} selectedId={selectedId} select={setSelectedId} changePage={setPage} busy={busy}/>{selected ? <KycDetailPane key={selected.user_id} selected={selected} busyChange={setBusy}/> : <section className="flex-1 w-full min-h-64 bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center justify-center"><span className="rounded-full bg-blue-50 px-4 py-3 font-semibold text-blue-700" aria-hidden="true">KYC</span><h2 className="mt-4 font-semibold text-lg">Select an application</h2><p className="mt-2 text-sm text-slate-600 max-w-sm">Choose an applicant from the list to view their documents, record decisions and check the verification status.</p></section>}</div>}
  </main>;
}
