import { invalidateLookups } from "@/shared/cache/lookupCache";
import axios from 'axios';
import { getPortalLoginUrl, getPortalType } from '@/config/portalConfig';
import { clearPortalSession, getSessionToken } from '@/auth/session';

const apiClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL, timeout: 60_000 });
const publicEndpoints = new Set(['/admin/login', '/admin/send-reset-otp', '/admin/verify-otp', '/admin/reset-password']);
const isPublic = (url?: string) => publicEndpoints.has((url ?? '').split('?')[0].replace(/\/$/, ''));
apiClient.interceptors.request.use(config => {
  const portal = getPortalType();
  if (!portal) throw new Error('Unrecognized portal hostname');
  if (!apiClient.defaults.baseURL) throw new Error('VITE_API_BASE_URL is not configured');
  if (!['get', 'head', 'options'].includes((config.method ?? 'get').toLowerCase())) invalidateLookups();
  config.headers.set('Accept', 'application/json');
  // Enable after the Laravel CORS and portal-binding middleware are deployed.
  if (import.meta.env.VITE_SEND_PORTAL_HEADER === 'true') config.headers.set('X-IndieKonnect-Portal', portal);
  if (isPublic(config.url)) {
    config.headers.delete('Authorization');
  } else if (!config.headers.has('Authorization')) {
    const token = getSessionToken();
    if (!token) throw new Error('Authentication required');
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  if (config.data instanceof FormData) { config.headers.delete('Content-Type'); if (config.timeout === 60_000) config.timeout = 180_000; }
  return config;
});
const invalidates = (method?: string) => !["get", "head", "options"].includes((method ?? "get").toLowerCase());
apiClient.interceptors.response.use(response => {
  if (invalidates(response.config.method)) invalidateLookups();
  return response;
}, error => {
  if (invalidates(error.config?.method)) invalidateLookups();
  const token = getSessionToken();
  const sent = error.config?.headers?.get?.('Authorization') ?? error.config?.headers?.Authorization;
  // Only invalidate the current session, not an uncommitted login candidate.
  if (error.response?.status === 401 && token && sent === `Bearer ${token}`) {
    clearPortalSession();
    window.location.replace(getPortalLoginUrl());
  }
  return Promise.reject(error);
});
export default apiClient;
