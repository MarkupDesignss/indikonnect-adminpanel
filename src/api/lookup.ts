import apiClient from './client';
import { getPortalType } from '@/config/portalConfig';
import { getSessionToken } from '@/auth/session';
import { readLookup } from '@/shared/cache/lookupCache';
// Explicit allowlist: no customer/order/financial/permission responses are cached.
type LookupEndpoint = '/categories' | '/brands' | '/tax-categories';
export async function getLookup<T>(endpoint: LookupEndpoint): Promise<{ data: T }> {
  const token = getSessionToken();
  const portal = getPortalType();
  if (!token || !portal) throw new Error('Authentication required');
  const data = await readLookup(`${portal}:${token}`, endpoint, async () => {
    const response = await apiClient.get<T>(endpoint, { headers: { Authorization: `Bearer ${token}` } });
    const control = String(response.headers["cache-control"] ?? "");
    const cacheable = !/(?:no-store|no-cache|must-revalidate|max-age\s*=\s*0\b)/i.test(control);
    const maxAge = /(?:^|,)\s*max-age\s*=\s*"?(\d+)/i.exec(control);
    const age = Math.max(0, Number(response.headers.age) || 0);
    return { data: response.data, cacheable, maxAgeMs: maxAge ? Math.max(0, Number(maxAge[1]) - age) * 1000 : undefined };
  });
  if (getSessionToken() !== token || getPortalType() !== portal) throw new Error('Session changed');
  return { data };
}
