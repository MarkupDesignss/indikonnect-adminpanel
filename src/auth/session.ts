import { resetLookups } from "../shared/cache/lookupCache";
import { getPortalType } from '../config/portalConfig';
const legacyKeys = ['adminToken', 'adminData', 'adminPermissions', 'adminRoles'];
const key = (name: string) => `indiekonnect:${getPortalType() ?? 'invalid'}:${name}`;
export const getSessionToken = () => getPortalType() ? localStorage.getItem(key('token')) : null;
export function clearPortalSession() {
  resetLookups();
  for (const name of ['token', 'profile']) localStorage.removeItem(key(name));
  for (const name of legacyKeys) { localStorage.removeItem(name); sessionStorage.removeItem(name); }
}
export function savePortalSession(token: string, profile: unknown) {
  if (!getPortalType() || !token.trim()) throw new Error('Invalid portal session');
  clearPortalSession();
  localStorage.setItem(key('profile'), JSON.stringify(profile));
  localStorage.setItem(key('token'), token);
}
export function savePortalProfile(profile: unknown) {
  if (getSessionToken()) localStorage.setItem(key('profile'), JSON.stringify(profile));
}
export const getStoredPortalProfile = () => getSessionToken() ? localStorage.getItem(key('profile')) : null;
export const isPortalSessionEvent = (event: StorageEvent) => event.key === null || event.key === key('token');
