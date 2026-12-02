import { RouterProvider } from 'react-router-dom';
import { getPortalType } from './config/portalConfig';
import { createPortalRouter } from './routes';
import { UnknownPortal } from './auth/PortalGuard';
const portal = getPortalType();
const router = portal ? createPortalRouter(portal) : null;
export default function App() { return router ? <RouterProvider router={router} /> : <UnknownPortal />; }
