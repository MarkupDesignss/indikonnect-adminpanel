import {useEffect,useRef,useState} from 'react';
import {Button} from '@/shared/ui/Button';
import {getApprovalReadiness,approveVerifiedMembership,reviewError,type ApprovalReadiness,type Application} from '../../../services/kycService';
import {KycDetailPane} from './KycDetailPane';
const messages:Record<string,string>={
  verified_evidence_missing:'Verified manual KYC evidence is missing. Document acceptance alone does not establish identity ownership.',
  registration_or_identity_incomplete:'Registration or identity validation is incomplete. Contact the authorized verification team.',
  account_unavailable:'Account is unavailable or not eligible for approval.',
  verification_service_unavailable:'Verification storage or configuration is unavailable. Contact support.',
  verified_and_ready:'Verified registration is eligible for final membership approval.',
  membership_approved:'Backend confirms approved membership. Normal sign-in checks still apply.'
};
export function RegisteredApprovalPane({id,applicant,busyChange,onClose}:{id:number;applicant:Application;busyChange:(b:boolean)=>void;onClose:()=>void}) {
  const [state,setState]=useState<ApprovalReadiness|null>(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [saving,setSaving]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const lock=useRef(false);
  const [reviewBusy,setReviewBusy]=useState(false);
  function reviewBusyChange(b:boolean){setReviewBusy(b);busyChange(b); }
  useEffect(()=>{const c=new AbortController();setState(null);setError('');setConfirmed(false);getApprovalReadiness(id,c.signal).then(x=>{if(!c.signal.aborted)setState(x);}).catch(e=>{if(!c.signal.aborted)setError(reviewError(e));});return()=>c.abort();},[id,attempt]);
  async function approve(){
    if(reviewBusy || lock.current || state?.state!=='eligible' || !confirmed || error)return;
    lock.current=true;setSaving(true);busyChange(true);setConfirmed(false);
    try { await approveVerifiedMembership(id); const fresh=await getApprovalReadiness(id);setState(fresh);if(fresh.state!=='approved')setError('Final approval was not confirmed. Reload status.'); }
    catch(e){setState(null);setError(`${reviewError(e)} Reload before retrying; the server may have recorded the action.`);}
    finally{lock.current=false;setSaving(false);busyChange(false);}
  }
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4" aria-busy={saving}>
    <header className="flex flex-wrap justify-between gap-2"><div><h2 className="text-lg font-semibold">Review Documents</h2><p className="text-sm text-slate-600">{applicant.full_name || `User #${id}`} · User ID: {id}</p></div><Button variant="secondary" disabled={saving||reviewBusy} onClick={onClose}>Close</Button></header>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {!state&&!error&&<p role="status">Checking document review authorization and approval eligibility…</p>}
    {state && (state.documentReviewAvailable ? <KycDetailPane key={id} selected={applicant} busyChange={reviewBusyChange}/> : <div className="space-y-3">
      <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Document review is unavailable for this application. The server has not authorized an application reference. The required application, account and document checks must pass before review. No document decision is confirmed by this screen.</p>
      <div className="grid gap-3 sm:grid-cols-3">{['Masked Aadhaar','PAN card','Bank ownership proof'].map(doc=><article key={doc} className="rounded-xl border border-slate-200 p-4 space-y-3"><h3 className="font-semibold">{doc}</h3><p className="text-xs text-slate-600">Review unavailable</p><Button variant="secondary" disabled>View document</Button><div className="flex flex-wrap gap-2"><Button disabled>Accept</Button><Button variant="secondary" disabled>Reject</Button></div></article>)}</div>
      {state.blockers.length>0 && <div className="rounded-xl border p-3 text-sm"><h3 className="font-semibold">Server-reported blockers</h3><ul className="mt-2 list-disc pl-5">{state.blockers.map(reason=><li key={reason}>{reason.replace(/_/g,' ')}</li>)}</ul></div>}
    </div>)}
    {state&&<div role="status" className={`rounded-xl border p-4 ${state.state==='blocked'?'bg-amber-50 text-amber-900':'bg-green-50 text-green-900'}`}><h3 className="font-semibold">{state.state==='eligible'?'Ready for final approval':state.state==='approved'?'Membership approved':'Approval blocked'}</h3><p className="text-sm mt-1">{messages[state.reason]||'Contact authorized support to review the application.'}</p></div>}
    {state?.state==='eligible'&&!error&&<><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={saving||reviewBusy} onChange={e=>setConfirmed(e.target.checked)}/>I confirm final approval of this verified membership.</label><Button disabled={!confirmed||saving||reviewBusy} onClick={approve}>{saving?'Approving…':'Approve verified membership'}</Button></>}
    <Button variant="secondary" disabled={saving||reviewBusy} onClick={()=>setAttempt(n=>n+1)}>Reload eligibility</Button>
  </section>;
}
