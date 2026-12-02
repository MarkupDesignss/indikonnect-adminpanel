import { PORTAL_NAMES, resolvePortal, type PortalType } from './portalPolicy';
export type { PortalType } from './portalPolicy';
export const getPortalType = (): PortalType | null => resolvePortal(window.location.hostname, import.meta.env.DEV);
export const getPortalName = (): string => { const p = getPortalType(); return p ? PORTAL_NAMES[p] : 'Unrecognized Portal'; };
export const getPortalBasePath = () => '/';
export const getPortalLoginUrl = () => `${window.location.origin}/login`;
export const getPortalUrl = (portal: PortalType) => import.meta.env.DEV && window.location.hostname.endsWith('.localhost')
  ? `${window.location.protocol}//${portal}.localhost${window.location.port ? ':' + window.location.port : ''}`
  : `https://${portal}.indiekonnect.com`;
export const getPortalConfig = () => ({ name: getPortalName(), primaryColor: '#2D6FE8', logo: '/assets/logo.png' });
