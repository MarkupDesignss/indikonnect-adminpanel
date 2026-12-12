import apiClient from '@/api/client';

export const documents = ['aadhaar', 'pan', 'bank'] as const;
export type DocumentKind = typeof documents[number];
export type Decision = 'accepted' | 'rejected';
export const reasons = {
  missing: 'Missing document', unreadable: 'Unreadable document',
  details_mismatch: 'Details do not match', invalid_document: 'Invalid document',
  ownership_unclear: 'Ownership unclear', other: 'Other (contact supervisor)',
} as const;
export type Reason = keyof typeof reasons;
export type Application = { user_id: number; submitted_at: string; expires_at: string | null; registration_step: number };
export type Queue = { data: Application[]; current_page: number; last_page: number; total: number };
export type DocumentStatus = { status: 'pending' | Decision; reason_code: Reason | null; reviewed_at: string | null };
export type Review = { documents: Record<DocumentKind, DocumentStatus>; document_review_status: 'pending' | Decision; can_submit_registration: boolean; can_login: boolean };
const root = '/admin/kyc/manual-applications';
const path = (id: number) => `${root}/${id}`;
function readReview(body: any): Review {
  const r = body?.data;
  if (body?.success !== true || !r || !documents.every(d => ['pending','accepted','rejected'].includes(r.documents?.[d]?.status)) || !['pending','accepted','rejected'].includes(r.document_review_status)) throw new Error('Unexpected review response');
  return r;
}
export async function getKycList(page: number, signal: AbortSignal): Promise<Queue> {
  const {data} = await apiClient.get(root, {params: {page}, signal});
  if (data?.success !== true || !Array.isArray(data.data?.data) || !Number.isInteger(data.data.current_page) || !Number.isInteger(data.data.last_page)) throw new Error('Unexpected queue response');
  return data.data;
}
export async function getReview(id: number, signal: AbortSignal) {
  const {data} = await apiClient.get(`${path(id)}/reference`, {signal});
  if (data?.success !== true || typeof data.application_ref !== 'string' || !/^[a-f0-9]{64}$/.test(data.application_ref)) throw new Error('Unexpected application reference');
  const ref: string = data.application_ref;
  const status = await apiClient.post(`${path(id)}/documents/status`, {application_ref: ref}, {signal});
  return {ref, review: readReview(status.data)};
}
export async function getDocument(id: number, ref: string, doc: DocumentKind, signal: AbortSignal): Promise<Blob> {
  const {data} = await apiClient.post(`${path(id)}/documents/${doc}/image`, {application_ref: ref}, {signal, responseType: 'blob'});
  if (!(data instanceof Blob) || data.type !== 'image/jpeg' || !data.size || data.size > 1048576) throw new Error('Unexpected document format');
  return data;
}
export async function saveDecision(id: number, ref: string, doc: DocumentKind, decision: Decision, reason?: Reason): Promise<Review> {
  const {data} = await apiClient.post(`${path(id)}/documents/${doc}/decision`, {application_ref: ref, decision, ...(decision === 'rejected' ? {reason_code: reason} : {})});
  return readReview(data);
}
export function reviewError(error: unknown): string {
  const status = (error as {response?: {status?: number}})?.response?.status;
  switch (status) {
    case 401: return 'Session expired. Sign in again.';
    case 403: return 'You do not have KYC review permission.';
    case 404: return 'Application or document not available. Check that the manual KYC routes are installed.';
    case 409: return 'Application or decision changed. Reload review before continuing.';
    case 422: return 'Application is incomplete, expired, ineligible or has invalid evidence. Contact authorized support.';
    case 429: return 'Review request limit reached. Retry later.';
    default: return 'Request failed. Check connectivity and backend configuration, then reload.';
  }
}
