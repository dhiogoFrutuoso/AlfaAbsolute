import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { NavDrawer } from '../components/NavDrawer';
import { useAuth } from '../context/useAuth';
import { ApiError, apiRequest } from '../services/api';
import type { AdminOverviewResponse } from '../types/auth';
import './AdminPage.css';

export function AdminPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await apiRequest<AdminOverviewResponse>('/api/admin/overview', {
        method: 'GET',
      });
      setOverview(data);
    } catch (error: unknown) {
      if (error instanceof ApiError || error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível carregar os dados administrativos.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<AdminOverviewResponse>('/api/admin/overview', { method: 'GET' })
      .then((data) => {
        if (active) {
          setOverview(data);
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError || error instanceof Error) {
          setErrorMessage(error.message);
        } else {
          setErrorMessage('Não foi possível carregar os dados administrativos.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div id="top" className="alfa-admin-page">
      <Header />
      <NavDrawer />

      <main className="alfa-admin-main">
        <div className="alfa-admin-header">
          <div>
            <p className="alfa-admin-header__eyebrow">ALFA ATELIER • ADMINISTRAÇÃO</p>
            <h1 className="alfa-admin-header__title">Painel Administrativo</h1>
            <p className="alfa-admin-header__sub">
              Autenticado como <strong>{user?.username}</strong> ({user?.email}) — validação RBAC
              ativa em tempo real no MongoDB.
            </p>
          </div>

          <div className="alfa-admin-header__actions">
            <button
              type="button"
              className="alfa-admin-btn"
              onClick={() => void loadOverview()}
              disabled={isLoading}
            >
              <RefreshCw size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Atualizar</span>
            </button>

            <Link to="/" className="alfa-admin-btn">
              <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Catálogo</span>
            </Link>
          </div>
        </div>

        {errorMessage && (
          <div className="alfa-auth-alert" role="alert">
            <AlertCircle size={16} strokeWidth={1.6} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="alfa-admin-metrics">
          <article className="alfa-admin-metric">
            <span className="alfa-admin-metric__label">Contas Registradas</span>
            <strong className="alfa-admin-metric__value">
              {isLoading ? '—' : (overview?.metrics.totalUsers ?? 0)}
            </strong>
          </article>
          <article className="alfa-admin-metric">
            <span className="alfa-admin-metric__label">Administradores Ativos</span>
            <strong className="alfa-admin-metric__value">
              {isLoading ? '—' : (overview?.metrics.activeAdmins ?? 0)}
            </strong>
          </article>
          <article className="alfa-admin-metric">
            <span className="alfa-admin-metric__label">Sessões Ativas</span>
            <strong className="alfa-admin-metric__value">
              {isLoading ? '—' : (overview?.metrics.activeSessions ?? 0)}
            </strong>
          </article>
          <article className="alfa-admin-metric">
            <span className="alfa-admin-metric__label">Eventos de Segurança (24h)</span>
            <strong className="alfa-admin-metric__value">
              {isLoading ? '—' : (overview?.metrics.securityEvents24h ?? 0)}
            </strong>
          </article>
        </div>

        <section className="alfa-admin-section" aria-labelledby="alfa-admin-audit-title">
          <h2 id="alfa-admin-audit-title" className="alfa-admin-section__title">
            <ShieldCheck
              size={18}
              strokeWidth={1.5}
              style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8, color: 'var(--alfa-wood)' }}
              aria-hidden="true"
            />
            Auditoria Recente de Segurança
          </h2>

          {isLoading ? (
            <p className="alfa-admin-empty">Carregando registros de auditoria…</p>
          ) : overview && overview.recentSecurityEvents.length > 0 ? (
            <div className="alfa-admin-table-wrap">
              <table className="alfa-admin-table">
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>E-mail</th>
                    <th>Rota</th>
                    <th>IP</th>
                    <th>Data/Hora</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.recentSecurityEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <span className="alfa-admin-badge">{ev.event}</span>
                      </td>
                      <td>{ev.email ?? '—'}</td>
                      <td>{ev.path}</td>
                      <td>{ev.ip}</td>
                      <td>{new Date(ev.createdAt).toLocaleString('pt-BR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="alfa-admin-empty">Nenhum evento de segurança registrado ainda.</p>
          )}
        </section>
      </main>

      <Footer />
      <CartDrawer />
    </div>
  );
}
