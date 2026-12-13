import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { documents, reasons, getReview, getDocument, saveDecision, reviewError, type Application, type DocumentKind, type Decision, type Reason, type Review, type DocumentStatus } from '../../../services/kycService';
const labels: Record<DocumentKind, string> = {aadhaar: 'Masked Aadhaar', pan: 'PAN card', bank: 'Bank ownership proof'};
const statusLabel = {pending:'Pending review', accepted:'Document accepted', rejected:'Document rejected'};
function DocumentCard({id, reference, doc, status, blocked, submit}: {id:number; reference:string; doc:DocumentKind; status:DocumentStatus; blocked:boolean; submit:(doc:DocumentKind, decision:Decision, reason?:Reason)=>void}) {
  const [url,setUrl] = useState<string|null>(null);
  const [loaded,setLoaded] = useState(false);
  const [viewing,setViewing] = useState(false);
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState(0);
  const [reason,setReason] = useState<Reason|''>('');
  const [checked,setChecked] = useState(false);
  const [confirm,setConfirm] = useState<Decision|null>(null);
  useEffect(() => {
    if (!viewing) return;
    const controller = new AbortController(); let objectUrl: string | undefined;
    setUrl(null); setLoaded(false); setChecked(false); setError('');
    getDocument(id,reference,doc,controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl=URL.createObjectURL(blob); setUrl(objectUrl);
    }).catch(e => { if (!controller.signal.aborted) setError(reviewError(e)); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  },[id,reference,doc,viewing,attempt]);
  const pending=status.status==='pending';
  return <article className="border border-slate-200 rounded-2xl bg-white p-5 space-y-4 shadow-sm">
    <div className="flex flex-wrap justify-between items-center gap-2"><h3 className="font-semibold text-slate-900">{labels[doc]}</h3><span className={`rounded px-2 py-1 text-xs ${status.status==='accepted'?'bg-green-50 text-green-800':status.status==='rejected'?'bg-red-50 text-red-800':'bg-amber-50 text-amber-800'}`}>{statusLabel[status.status]}</span></div>
    {status.reviewed_at && <p className="text-xs text-gray-600">Reviewed: {status.reviewed_at}</p>}
    {status.reason_code && <p className="text-sm">Reason: {reasons[status.reason_code] ?? status.reason_code}</p>}
    {!viewing ? <Button variant="secondary" disabled={blocked} onClick={()=>setViewing(true)}>View private document</Button> : <>
      <div className="flex gap-2"><Button variant="secondary" disabled={blocked} onClick={()=>{setViewing(false);setUrl(null);setLoaded(false);setChecked(false);setConfirm(null);setError('');}}>Close preview</Button>{error && <Button variant="secondary" disabled={blocked} onClick={()=>setAttempt(n=>n+1)}>Retry preview</Button>}</div>
      {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : url ? <img src={url} alt={`${labels[doc]} submitted by user #${id}`} className="w-full max-h-[75vh] object-contain bg-slate-50 border rounded-xl" onLoad={()=>setLoaded(true)} onError={()=>{setLoaded(false);setError('Document image could not be displayed.');}}/> : <p role="status" className="text-sm">Loading private document…</p>}
    </>}
    {pending && <div className="space-y-3 border-t pt-3">
      <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={checked} disabled={blocked || !loaded || !viewing} onChange={e=>{setChecked(e.target.checked);setConfirm(null);}}/><span>I reviewed this document and checked the submitted details using the authorized review process.</span></label>
      <Button disabled={blocked || !loaded || !checked || !viewing} onClick={()=>setConfirm('accepted')} className="!bg-emerald-700 !text-white hover:!bg-emerald-800 disabled:!opacity-50">Accept document</Button>
      <label className="block text-sm">Rejection reason<select className="mt-1 block w-full border rounded p-2" value={reason} disabled={blocked} onChange={e=>{setReason(e.target.value as Reason|'');setConfirm(null);}}><option value="">Select reason</option>{Object.entries(reasons).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <Button variant="secondary" className="!text-red-700" disabled={blocked || !reason} onClick={()=>setConfirm('rejected')}>Reject document</Button>
      {confirm && <div role="group" aria-label="Confirm document decision" className="bg-amber-50 border border-amber-200 p-3 rounded space-y-2"><p className="text-sm">Confirm {confirm === 'accepted'?'acceptance':'rejection'} of {labels[doc]} for user #{id}? This decision cannot be edited here.</p><div className="flex flex-wrap gap-2"><Button disabled={blocked || (confirm==='accepted' ? !loaded || !checked || !viewing : !reason)} onClick={()=>{const d=confirm;setConfirm(null);submit(doc,d,d==='rejected'&&reason?reason:undefined);}}>Confirm decision</Button><Button variant="secondary" disabled={blocked} onClick={()=>setConfirm(null)}>Cancel</Button></div></div>}
    </div>}
  </article>;
}
export function KycDetailPane({selected,busyChange}: {selected:Application; busyChange:(busy:boolean)=>void}) {
  const [state,setState] = useState<{ref:string;review:Review}|null>(null);
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState(0);
  const [saving,setSaving] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(()=>{mounted.current=true; return()=>{mounted.current=false;};},[]);
  useEffect(()=>{const controller=new AbortController();setState(null);setError('');getReview(selected.user_id,controller.signal).then(r=>{if(!controller.signal.aborted)setState(r);}).catch(e=>{if(!controller.signal.aborted)setError(reviewError(e));});return()=>controller.abort();},[selected.user_id,attempt]);
  async function submit(doc:DocumentKind,decision:Decision,reason?:Reason) {
    if (!state || locked.current || error || state.review.documents[doc].status!=='pending') return;
    locked.current=true;setSaving(true);busyChange(true);
    try {const review=await saveDecision(selected.user_id,state.ref,doc,decision,reason);if(mounted.current)setState({...state,review});}
    catch(e){if(mounted.current)setError(`${reviewError(e)} Decision may have reached the server. Reload to confirm before retrying.`);}
    finally{locked.current=false;if(mounted.current){setSaving(false);busyChange(false);}}
  }
  return <section className="min-w-0 flex-1 space-y-4" aria-busy={saving}>
    <header className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{selected.full_name?.trim() || `User #${selected.user_id}`}</h2><p className="text-sm text-gray-600">User ID: {selected.user_id} · Submitted: {selected.submitted_at}</p></div><Button variant="secondary" disabled={saving} onClick={()=>{setState(null);setError('');setAttempt(n=>n+1);}}>Reload review</Button></header>
    {error && <p role="alert" className="p-3 bg-red-50 text-red-800 border rounded">{error}</p>}
    {!state && !error && <p role="status">Loading application review…</p>}
    {state && <><div className="border border-slate-200 rounded-2xl bg-white p-5 shadow-sm space-y-4"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold text-lg">Document verification</h3><p className="text-sm text-slate-600 mt-1">Review each document before recording your decision.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold self-start">{documents.filter(d=>state.review.documents[d].status==='accepted').length} of 3 accepted</span></div><div className="grid grid-cols-3 gap-2" aria-label="Document review progress">{documents.map(doc=><div key={doc} className="min-w-0"><div className={`h-2 rounded-full ${state.review.documents[doc].status==='accepted'?'bg-emerald-600':state.review.documents[doc].status==='rejected'?'bg-red-500':'bg-slate-200'}`}/><p className="mt-1 text-xs capitalize text-slate-600">{doc} · {state.review.documents[doc].status}</p></div>)}</div><div role="status" className={`rounded-xl border p-4 text-sm ${state.review.can_login===true?'bg-emerald-50 border-emerald-200 text-emerald-900':state.review.document_review_status==='rejected'?'bg-red-50 border-red-200 text-red-900':'bg-amber-50 border-amber-200 text-amber-900'}`}><p className="font-semibold">{state.review.can_login===true?'Backend confirms login eligibility':state.review.document_review_status==='accepted'?'All documents accepted · activation not confirmed':state.review.document_review_status==='rejected'?'Document correction required':'Review pending'}</p><p className="mt-1">{state.review.can_login===true?'The server reports that this applicant is eligible to sign in.':state.review.registration_blocker==='manual_verifier_not_configured'?'Verification service is not configured. Contact the authorized verification team.':state.review.registration_blocker==='independent_evidence_and_enrollment_required'?'Identity authenticity and ownership evidence still require verified enrollment.':state.review.document_review_status==='rejected'?'The applicant needs the authorized correction process.':state.review.document_review_status==='accepted'?'Final registration and portal activation have not been confirmed by the server.':'Complete the document review to continue.'}</p></div></div><div className="grid grid-cols-1 xl:grid-cols-2 gap-4">{documents.map(doc=><DocumentCard key={`${state.ref}:${doc}`} id={selected.user_id} reference={state.ref} doc={doc} status={state.review.documents[doc]} blocked={saving || !!error} submit={submit}/>)}</div></>}

  </section>;
}
