import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';

interface AdminRouteProps {
  children: ReactNode;
}

export function AdminRoute({ children }: AdminRouteProps) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="alfa-route-guard" role="status" aria-live="polite">
        <span className="alfa-route-guard__eyebrow">ALFA ATELIER • ADMIN</span>
        <p className="alfa-route-guard__copy">Validando permissões administrativas…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!isAdmin) {
    return (
      <div className="alfa-route-guard" role="alert">
        <div className="alfa-route-guard__card">
          <div className="alfa-route-guard__icon">
            <ShieldAlert size={24} strokeWidth={1.5} />
          </div>
          <p className="alfa-route-guard__eyebrow">HTTP 403 • ACESSO RESTRITO</p>
          <h1 className="alfa-route-guard__title">Área exclusiva para administradores</h1>
          <p className="alfa-route-guard__copy">
            Sua conta autenticada não possui permissão administrativa para acessar este painel.
          </p>
          <Link to="/" className="alfa-route-guard__btn">
            Voltar ao catálogo ALFA
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
