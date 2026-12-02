import { PageLoading } from "@/shared/ui/PageLoading";
import { StatusPanel } from "@/shared/ui/StatusPanel";
import { Button } from "@/shared/ui/Button";
import { PORTALS, PORTAL_NAMES } from "../config/portalPolicy";
import { invalidateLookups } from "@/shared/cache/lookupCache";
import { useEffect } from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { getPortalType, getPortalName, getPortalLoginUrl } from '../config/portalConfig';
import { clearPortalSession, getSessionToken, isPortalSessionEvent } from './session';
import { usePermissions } from '../pages/permissions/usePermissions';
import { canAccessRoute } from '../config/routePermissions';
import { canEnterPortal } from '../config/portalPolicy';
import { adminApi } from '../api/endpoints/Auth';

export function AccessDenied({ message = 'You do not have permission to access this page.' }: {message?: string}) {
  return <StatusPanel title="403 — Access denied" message={message} alert actions={<Link className="ik-button ik-button--primary" to="/dashboard">Back to dashboard</Link>}/>;
}
export function UnknownPortal() {
  const local = import.meta.env.DEV && ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname);
  return <StatusPanel screen title={local ? 'Choose your local portal' : 'Unrecognized portal'} alert={!local}
    message={local ? 'Open an assigned local subdomain. Role validation remains active.' : 'Open your assigned IndieKonnect subdomain. This hostname cannot access the application.'}
    actions={local ? PORTALS.map(portal => <a key={portal} className="ik-button ik-button--primary" href={`${window.location.protocol}//${portal}.localhost${window.location.port ? ':' + window.location.port : ''}/login`}>{PORTAL_NAMES[portal]}</a>) : undefined}/>;
}
export function PortalNotFound() {
  return <StatusPanel title="404 — Page not found" message={`This page is not available in ${getPortalName()}.`} actions={<Link className="ik-button ik-button--primary" to="/dashboard">Back to dashboard</Link>}/>;
}
function VerifiedSession() {
  const permissions = usePermissions();
  useEffect(() => {
    const refresh = () => { invalidateLookups(); if (getSessionToken()) void permissions.refetch(); };
    const storage = (event: StorageEvent) => { if (isPortalSessionEvent(event)) window.location.reload(); };
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', storage);
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('storage', storage); };
  }, [permissions.refetch]);
  if (permissions.loading) return <PageLoading screen message="Verifying portal access…"/>;
  if (permissions.error || !canEnterPortal(getPortalType(), permissions.data)) {
    return <StatusPanel screen alert title="Access denied" message={`Your session could not be verified for ${getPortalName()}.`} actions={<><Button variant="secondary" onClick={() => void permissions.refetch()}>Retry verification</Button><Button onClick={async () => { try { await adminApi.logout(); } catch { /* Local cleanup still required. */ } finally { clearPortalSession(); window.location.replace(getPortalLoginUrl()); } }}>Return to login</Button></>}/>;
  }
  return <Outlet />;
}
export function PortalGuard() {
  if (!getPortalType()) return <UnknownPortal />;
  if (!getSessionToken()) return <Navigate to="/login" replace />;
  return <VerifiedSession />;
}
export function RoutePermissionGuard({ path, children }: {path: string; children: React.ReactNode}) {
  const permissions = usePermissions();
  if (permissions.loading) return <PageLoading message="Checking permissions…"/>;
  if (permissions.error || !canAccessRoute(getPortalType(), path, permissions)) return <AccessDenied />;
  return <>{children}</>;
}
