import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';

interface AdminRouteProps {
  children: ReactNode;
}

/**
 * Strictly protects `/escritorio`:
 * - While auth state is loading, renders nothing that triggers `/api/admin/*`.
 * - Visitors or non-admin users are immediately redirected to `/` before the
 *   lazy-loaded admin bundle is ever downloaded or mounted.
 */
export function AdminRoute({ children }: AdminRouteProps) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="alfa-route-guard" role="status" aria-live="polite">
        <span className="alfa-route-guard__eyebrow">ALFA ABSOLUTE</span>
        <p className="alfa-route-guard__copy">Verificando acesso…</p>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
