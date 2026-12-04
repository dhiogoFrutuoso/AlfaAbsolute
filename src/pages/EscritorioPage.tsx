import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Copy,
  Edit3,
  Loader2,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FeaturedProductsModal } from '../components/admin/FeaturedProductsModal';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { NavDrawer } from '../components/NavDrawer';
import { useAuth } from '../context/useAuth';
import { ApiError, apiRequest } from '../services/api';
import type {
  AdminDashboardResponse,
  AdminProduct,
  AdminProductsResponse,
  AdminSecurityAlertsResponse,
  AdminUsersResponse,
  DashboardPeriod,
  ProductStatus,
} from '../types/storefront';
import { formatBRL } from '../utils/format';
import './AdminPage.css';
import './EscritorioPage.css';

type AdminTab = 'metrics' | 'products' | 'security';

const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'all', label: 'Total' },
];

function getCategoryBadgeLabel(product: AdminProduct): string {
  if (product.categoryType === 'combo_offer') return 'Combo + Oferta';
  if (product.categoryType === 'offer') return 'Oferta';
  if (product.categoryType === 'combo') return 'Combo';
  return product.customCategoryName || 'Personalizada';
}

function getStatusLabel(status: ProductStatus): string {
  if (status === 'active') return 'Ativo';
  if (status === 'paused') return 'Pausado';
  return 'Esgotado';
}

export default function EscritorioPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('metrics');
  const [period, setPeriod] = useState<DashboardPeriod>('7d');

  // Metrics
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(true);

  // Products
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [isFeaturedModalOpen, setIsFeaturedModalOpen] = useState(false);

  // Users & Security
  const [usersData, setUsersData] = useState<AdminUsersResponse | null>(null);
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersStatusFilter, setUsersStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [alertsData, setAlertsData] = useState<AdminSecurityAlertsResponse | null>(null);
  const [alertTypeFilter, setAlertTypeFilter] = useState<string>('all');
  const [alertPeriod, setAlertPeriod] = useState<'24h' | '7d'>('7d');
  const [loadingSecurity, setLoadingSecurity] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (selectedPeriod: DashboardPeriod) => {
    setLoadingDashboard(true);
    try {
      const data = await apiRequest<AdminDashboardResponse>(
        `/api/admin/dashboard?period=${selectedPeriod}`,
      );
      setDashboard(data);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError || error instanceof Error
          ? error.message
          : 'Erro ao carregar métricas.',
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const data = await apiRequest<AdminProductsResponse>('/api/admin/products');
      setProducts(data.products);
      setCustomCategories(data.customCategories);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError || error instanceof Error
          ? error.message
          : 'Erro ao carregar produtos.',
      );
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchUsersAndAlerts = useCallback(async () => {
    setLoadingSecurity(true);
    try {
      const params = new URLSearchParams({
        page: String(usersPage),
        limit: '15',
        status: usersStatusFilter,
      });
      if (usersSearch.trim()) params.set('search', usersSearch.trim());

      const [uData, aData] = await Promise.all([
        apiRequest<AdminUsersResponse>(`/api/admin/users?${params.toString()}`),
        apiRequest<AdminSecurityAlertsResponse>(
          `/api/admin/security-alerts?type=${encodeURIComponent(alertTypeFilter)}&period=${alertPeriod}`,
        ),
      ]);
      setUsersData(uData);
      setAlertsData(aData);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError || error instanceof Error
          ? error.message
          : 'Erro ao carregar usuários e alertas de segurança.',
      );
    } finally {
      setLoadingSecurity(false);
    }
  }, [usersPage, usersSearch, usersStatusFilter, alertTypeFilter, alertPeriod]);

  useEffect(() => {
    void fetchDashboard(period);
  }, [period, fetchDashboard]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    if (activeTab === 'security') {
      void fetchUsersAndAlerts();
    }
  }, [activeTab, fetchUsersAndAlerts]);

  const handleRefreshAll = () => {
    setErrorMessage(null);
    void fetchDashboard(period);
    void fetchProducts();
    if (activeTab === 'security') {
      void fetchUsersAndAlerts();
    }
  };

  const handleQuickStatus = async (productId: string, status: ProductStatus) => {
    setBusyProductId(productId);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ product: AdminProduct }>(
        `/api/admin/products/${productId}/status`,
        { method: 'PATCH', body: { status } },
      );
      setProducts((prev) => prev.map((p) => (p._id === productId ? res.product : p)));
      void fetchDashboard(period);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Erro ao alterar status.');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDuplicate = async (productId: string) => {
    setBusyProductId(productId);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ product: AdminProduct }>(
        `/api/admin/products/${productId}/duplicate`,
        { method: 'POST' },
      );
      setProducts((prev) => [res.product, ...prev]);
      void fetchDashboard(period);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Erro ao duplicar produto.');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDelete = async (product: AdminProduct) => {
    const confirmed = window.confirm(
      `Deseja excluir permanentemente "${product.title}"? Se estiver nos Produtos Principais, ele será removido automaticamente.`,
    );
    if (!confirmed) return;

    setBusyProductId(product._id);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/admin/products/${product._id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      void fetchDashboard(period);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Erro ao excluir produto.');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleToggleBlockUser = async (targetUserId: string, currentlyBlocked: boolean) => {
    setBusyUserId(targetUserId);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/admin/users/${targetUserId}/block`, {
        method: 'PATCH',
        body: { isBlocked: !currentlyBlocked },
      });
      await fetchUsersAndAlerts();
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Erro ao atualizar status da conta.',
      );
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div id="top" className="alfa-admin-page">
      <Header />
      <NavDrawer />

      <main className="alfa-admin-main">
        <div className="alfa-admin-header">
          <div>
            <p className="alfa-admin-header__eyebrow">ALFA ABSOLUTE • ESCRITÓRIO</p>
            <h1 className="alfa-admin-header__title">Dashboard Administrativo</h1>
            <p className="alfa-admin-header__sub">
              Administrador: <strong>{user?.username}</strong> ({user?.email})
            </p>
          </div>

          <div className="alfa-admin-header__actions">
            <button
              type="button"
              className="alfa-admin-btn alfa-admin-btn--primary"
              onClick={() => {
                setEditingProduct(null);
                setIsProductModalOpen(true);
              }}
            >
              <Plus size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>Postar Produto Novo</span>
            </button>

            <button
              type="button"
              className="alfa-admin-btn alfa-admin-btn--wood"
              onClick={() => setIsFeaturedModalOpen(true)}
            >
              <Star size={14} strokeWidth={1.7} aria-hidden="true" />
              <span>Editar Produtos Principais</span>
            </button>

            <button
              type="button"
              className="alfa-admin-btn"
              onClick={handleRefreshAll}
              disabled={loadingDashboard && loadingProducts}
            >
              <RefreshCw size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Atualizar</span>
            </button>

            <Link to="/" className="alfa-admin-btn">
              <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Vitrine</span>
            </Link>
          </div>
        </div>

        {errorMessage && (
          <div className="alfa-auth-alert" role="alert">
            <AlertCircle size={16} strokeWidth={1.6} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <nav className="alfa-admin-tabs" role="tablist" aria-label="Seções do escritório">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'metrics'}
            className={`alfa-admin-tab ${activeTab === 'metrics' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('metrics')}
          >
            Visão Geral &amp; Métricas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'products'}
            className={`alfa-admin-tab ${activeTab === 'products' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('products')}
          >
            Produtos ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            className={`alfa-admin-tab ${activeTab === 'security' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            Usuários &amp; Segurança
          </button>
        </nav>

        {/* TAB 1: METRICS */}
        {activeTab === 'metrics' && (
          <div className="alfa-admin-stack">
            <div className="alfa-period-bar">
              <span className="alfa-period-bar__label">Período das métricas:</span>
              <div className="alfa-period-pills" role="group" aria-label="Filtro de período">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`alfa-chip ${period === opt.value ? 'is-active' : ''}`}
                    onClick={() => setPeriod(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="alfa-admin-metrics">
              <article className="alfa-admin-metric">
                <span className="alfa-admin-metric__label">Visitas no Site</span>
                <strong className="alfa-admin-metric__value">
                  {loadingDashboard ? '—' : (dashboard?.metrics.totalVisits ?? 0)}
                </strong>
                <span className="alfa-admin-metric__sub">
                  {loadingDashboard
                    ? ''
                    : `${dashboard?.metrics.uniqueDailyVisitors ?? 0} visitantes únicos diários`}
                </span>
              </article>

              <article className="alfa-admin-metric">
                <span className="alfa-admin-metric__label">Novos Cadastros</span>
                <strong className="alfa-admin-metric__value">
                  {loadingDashboard ? '—' : (dashboard?.metrics.newRegistrations ?? 0)}
                </strong>
                <span className="alfa-admin-metric__sub">
                  {loadingDashboard
                    ? ''
                    : `Total de contas: ${dashboard?.metrics.totalUsers ?? 0}`}
                </span>
              </article>

              <article className="alfa-admin-metric">
                <span className="alfa-admin-metric__label">Logins no Período</span>
                <strong className="alfa-admin-metric__value">
                  {loadingDashboard ? '—' : (dashboard?.metrics.totalLogins ?? 0)}
                </strong>
                <span className="alfa-admin-metric__sub">
                  {loadingDashboard
                    ? ''
                    : `${dashboard?.metrics.newUserLogins ?? 0} de novos usuários`}
                </span>
              </article>

              <article className="alfa-admin-metric">
                <span className="alfa-admin-metric__label">Cliques no WhatsApp</span>
                <strong className="alfa-admin-metric__value">
                  {loadingDashboard ? '—' : (dashboard?.metrics.totalWhatsappClicks ?? 0)}
                </strong>
                <span className="alfa-admin-metric__sub">
                  {loadingDashboard
                    ? ''
                    : `${dashboard?.metrics.activeProducts ?? 0} ativos • ${dashboard?.metrics.pausedProducts ?? 0} pausados • ${dashboard?.metrics.soldOutProducts ?? 0} esgotados`}
                </span>
              </article>
            </div>

            <section className="alfa-admin-section">
              <h2 className="alfa-admin-section__title">
                <MessageCircle
                  size={18}
                  strokeWidth={1.6}
                  style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8, color: 'var(--alfa-wood)' }}
                  aria-hidden="true"
                />
                Produtos Mais Desejados (Cliques no WhatsApp)
              </h2>

              {loadingDashboard ? (
                <p className="alfa-admin-empty">Carregando ranking…</p>
              ) : dashboard && dashboard.topDesiredProducts.length > 0 ? (
                <div className="alfa-admin-table-wrap">
                  <table className="alfa-admin-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Produto</th>
                        <th>Preço</th>
                        <th>Direto</th>
                        <th>Sacola</th>
                        <th>Total Cliques</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.topDesiredProducts.map((item, idx) => (
                        <tr key={item.productId}>
                          <td>
                            <strong>#{idx + 1}</strong>
                          </td>
                          <td>
                            <div className="alfa-admin-prod-cell">
                              {item.thumbnail && (
                                <img
                                  src={item.thumbnail}
                                  alt={item.title}
                                  className="alfa-admin-thumb"
                                />
                              )}
                              <span>{item.title}</span>
                            </div>
                          </td>
                          <td>{formatBRL(item.price)}</td>
                          <td>{item.directClicks}</td>
                          <td>{item.cartClicks}</td>
                          <td>
                            <span className="alfa-admin-badge">{item.clicks}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="alfa-admin-empty">
                  Nenhum clique no WhatsApp registrado neste período.
                </p>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: PRODUCTS */}
        {activeTab === 'products' && (
          <section className="alfa-admin-section">
            <div className="alfa-section-top-row">
              <h2 className="alfa-admin-section__title" style={{ marginBottom: 0 }}>
                <Package
                  size={18}
                  strokeWidth={1.6}
                  style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8, color: 'var(--alfa-wood)' }}
                  aria-hidden="true"
                />
                Todos os Produtos Cadastrados
              </h2>
              <button
                type="button"
                className="alfa-admin-btn alfa-admin-btn--primary"
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
              >
                <Plus size={14} strokeWidth={1.8} />
                <span>Novo Produto</span>
              </button>
            </div>

            {loadingProducts ? (
              <p className="alfa-admin-empty">Carregando produtos…</p>
            ) : products.length === 0 ? (
              <p className="alfa-admin-empty">
                Nenhum produto cadastrado ainda. Clique em <strong>Postar Produto Novo</strong> para começar.
              </p>
            ) : (
              <div className="alfa-admin-table-wrap">
                <table className="alfa-admin-table">
                  <thead>
                    <tr>
                      <th>Produto</th>
                      <th>Preço</th>
                      <th>Categoria / Selos</th>
                      <th>WhatsApp</th>
                      <th>Status (1 clique)</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => {
                      const isBusy = busyProductId === product._id;
                      return (
                        <tr key={product._id}>
                          <td>
                            <div className="alfa-admin-prod-cell">
                              {product.images[0] && (
                                <img
                                  src={product.images[0]}
                                  alt={product.title}
                                  className="alfa-admin-thumb"
                                />
                              )}
                              <div>
                                <strong>{product.title}</strong>
                                {product.isFeatured && (
                                  <div>
                                    <span className="alfa-mini-tag alfa-mini-tag--featured">
                                      Principal #{(product.featuredOrder ?? 0) + 1}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="alfa-admin-price-col">
                              <strong>{formatBRL(product.price)}</strong>
                              {product.originalPrice && product.originalPrice > product.price && (
                                <span className="alfa-admin-old-price">
                                  De {formatBRL(product.originalPrice)} (-{product.discountPercent}%)
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="alfa-admin-badges-wrap">
                              <span className="alfa-admin-badge">
                                {getCategoryBadgeLabel(product)}
                              </span>
                              {product.isOfferExpired && (
                                <span className="alfa-mini-tag alfa-mini-tag--expired">
                                  Oferta expirada
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <span className="alfa-admin-badge">{product.whatsappClicks}</span>
                          </td>
                          <td>
                            <select
                              value={product.status}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleQuickStatus(
                                  product._id,
                                  e.target.value as ProductStatus,
                                )
                              }
                              className={`alfa-status-select is-${product.status}`}
                              aria-label={`Status de ${product.title}`}
                            >
                              <option value="active">Ativo</option>
                              <option value="paused">Pausado</option>
                              <option value="sold_out">Esgotado</option>
                            </select>
                            <span className="alfa-sr-only">
                              {getStatusLabel(product.status)}
                            </span>
                          </td>
                          <td>
                            <div className="alfa-row-actions">
                              <button
                                type="button"
                                className="alfa-row-btn"
                                disabled={isBusy}
                                title="Duplicar produto"
                                onClick={() => void handleDuplicate(product._id)}
                              >
                                <Copy size={14} strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                className="alfa-row-btn"
                                disabled={isBusy}
                                title="Editar produto"
                                onClick={() => {
                                  setEditingProduct(product);
                                  setIsProductModalOpen(true);
                                }}
                              >
                                <Edit3 size={14} strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                className="alfa-row-btn alfa-row-btn--danger"
                                disabled={isBusy}
                                title="Excluir produto"
                                onClick={() => void handleDelete(product)}
                              >
                                <Trash2 size={14} strokeWidth={1.6} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: USERS & SECURITY ALERTS */}
        {activeTab === 'security' && (
          <div className="alfa-admin-stack">
            {/* Users Management */}
            <section className="alfa-admin-section">
              <div className="alfa-section-top-row">
                <h2 className="alfa-admin-section__title" style={{ marginBottom: 0 }}>
                  <Users
                    size={18}
                    strokeWidth={1.6}
                    style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8, color: 'var(--alfa-wood)' }}
                    aria-hidden="true"
                  />
                  Gestão de Usuários
                </h2>

                <div className="alfa-security-filters">
                  <input
                    type="search"
                    placeholder="Buscar username ou e-mail..."
                    value={usersSearch}
                    onChange={(e) => {
                      setUsersSearch(e.target.value);
                      setUsersPage(1);
                    }}
                    className="alfa-landing-select"
                  />
                  <select
                    value={usersStatusFilter}
                    onChange={(e) => {
                      setUsersStatusFilter(e.target.value as 'all' | 'active' | 'blocked');
                      setUsersPage(1);
                    }}
                    className="alfa-landing-select"
                  >
                    <option value="all">Status: Todos</option>
                    <option value="active">Ativos</option>
                    <option value="blocked">Bloqueados</option>
                  </select>
                </div>
              </div>

              {loadingSecurity && !usersData ? (
                <p className="alfa-admin-empty">Carregando usuários…</p>
              ) : usersData && usersData.users.length > 0 ? (
                <>
                  <div className="alfa-admin-table-wrap">
                    <table className="alfa-admin-table">
                      <thead>
                        <tr>
                          <th>Usuário</th>
                          <th>E-mail</th>
                          <th>Papel</th>
                          <th>Termos</th>
                          <th>Cadastro / Último Login</th>
                          <th>Status</th>
                          <th>Ação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersData.users.map((u) => {
                          const isProtected = u.role === 'admin' || u.id === user?.id;
                          const isBusy = busyUserId === u.id;
                          return (
                            <tr key={u.id}>
                              <td>
                                <strong>{u.username}</strong>
                              </td>
                              <td>{u.email}</td>
                              <td>
                                <span className="alfa-admin-badge">{u.role}</span>
                              </td>
                              <td>{u.termsVersion ? `v${u.termsVersion}` : '—'}</td>
                              <td>
                                <div className="alfa-admin-price-col">
                                  <span>{new Date(u.createdAt).toLocaleDateString('pt-BR')}</span>
                                  <span className="alfa-admin-old-price" style={{ textDecoration: 'none' }}>
                                    Login:{' '}
                                    {u.lastLoginAt
                                      ? new Date(u.lastLoginAt).toLocaleString('pt-BR')
                                      : 'Nunca'}
                                  </span>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`alfa-mini-tag ${u.isBlocked ? 'alfa-mini-tag--expired' : 'alfa-mini-tag--active'}`}
                                >
                                  {u.isBlocked ? 'Bloqueado' : 'Ativo'}
                                </span>
                              </td>
                              <td>
                                {isProtected ? (
                                  <span className="alfa-admin-old-price" style={{ textDecoration: 'none' }}>
                                    Protegido
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    className={`alfa-admin-btn ${u.isBlocked ? '' : 'alfa-admin-btn--danger'}`}
                                    disabled={isBusy}
                                    onClick={() => void handleToggleBlockUser(u.id, u.isBlocked)}
                                  >
                                    {isBusy ? (
                                      <Loader2 size={13} className="alfa-spin" />
                                    ) : u.isBlocked ? (
                                      <CheckCircle2 size={13} />
                                    ) : (
                                      <Ban size={13} />
                                    )}
                                    <span>{u.isBlocked ? 'Desbloquear' : 'Bloquear'}</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {usersData.pagination.totalPages > 1 && (
                    <div className="alfa-pagination">
                      <button
                        type="button"
                        className="alfa-admin-btn"
                        disabled={usersPage <= 1}
                        onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      >
                        Anterior
                      </button>
                      <span>
                        Página {usersData.pagination.page} de {usersData.pagination.totalPages}
                      </span>
                      <button
                        type="button"
                        className="alfa-admin-btn"
                        disabled={usersPage >= usersData.pagination.totalPages}
                        onClick={() => setUsersPage((p) => p + 1)}
                      >
                        Próxima
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="alfa-admin-empty">Nenhum usuário encontrado.</p>
              )}
            </section>

            {/* Security Alerts */}
            <section className="alfa-admin-section">
              <div className="alfa-section-top-row">
                <h2 className="alfa-admin-section__title" style={{ marginBottom: 0 }}>
                  <ShieldAlert
                    size={18}
                    strokeWidth={1.6}
                    style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8, color: 'var(--alfa-wood)' }}
                    aria-hidden="true"
                  />
                  Alertas de Segurança
                </h2>

                <div className="alfa-security-filters">
                  <select
                    value={alertTypeFilter}
                    onChange={(e) => setAlertTypeFilter(e.target.value)}
                    className="alfa-landing-select"
                  >
                    <option value="all">Todos os alertas</option>
                    <option value="RATE_LIMIT_EXCEEDED">Rate Limit</option>
                    <option value="LOGIN_LOCKED">Força Bruta (Bloqueio)</option>
                    <option value="RECAPTCHA_FAILED">Falha reCAPTCHA v3</option>
                    <option value="REFRESH_TOKEN_REUSE">Reuso de Refresh Token</option>
                    <option value="ADMIN_ACCESS_DENIED">Acesso Admin Negado</option>
                    <option value="USER_BLOCKED">Conta Bloqueada</option>
                  </select>

                  <select
                    value={alertPeriod}
                    onChange={(e) => setAlertPeriod(e.target.value as '24h' | '7d')}
                    className="alfa-landing-select"
                  >
                    <option value="24h">Últimas 24h</option>
                    <option value="7d">Últimos 7 dias</option>
                  </select>
                </div>
              </div>

              {alertsData && (
                <div className="alfa-admin-metrics" style={{ marginTop: 16 }}>
                  <article className="alfa-admin-metric">
                    <span className="alfa-admin-metric__label">Força Bruta / Rate Limit</span>
                    <strong className="alfa-admin-metric__value">
                      {alertsData.summary.bruteForce.last24h}
                    </strong>
                    <span className="alfa-admin-metric__sub">
                      24h • {alertsData.summary.bruteForce.last7d} em 7d
                    </span>
                  </article>
                  <article className="alfa-admin-metric">
                    <span className="alfa-admin-metric__label">Falhas reCAPTCHA v3</span>
                    <strong className="alfa-admin-metric__value">
                      {alertsData.summary.recaptchaFailed.last24h}
                    </strong>
                    <span className="alfa-admin-metric__sub">
                      24h • {alertsData.summary.recaptchaFailed.last7d} em 7d
                    </span>
                  </article>
                  <article className="alfa-admin-metric">
                    <span className="alfa-admin-metric__label">Reuso de Refresh Token</span>
                    <strong className="alfa-admin-metric__value">
                      {alertsData.summary.refreshTokenReuse.last24h}
                    </strong>
                    <span className="alfa-admin-metric__sub">
                      24h • {alertsData.summary.refreshTokenReuse.last7d} em 7d
                    </span>
                  </article>
                  <article className="alfa-admin-metric">
                    <span className="alfa-admin-metric__label">Acesso Admin Negado</span>
                    <strong className="alfa-admin-metric__value">
                      {alertsData.summary.adminAccessDenied.last24h}
                    </strong>
                    <span className="alfa-admin-metric__sub">
                      24h • {alertsData.summary.adminAccessDenied.last7d} em 7d
                    </span>
                  </article>
                </div>
              )}

              {alertsData && alertsData.events.length > 0 ? (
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
                      {alertsData.events.map((ev) => (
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
                <p className="alfa-admin-empty">
                  Nenhum alerta de segurança registrado no período selecionado.
                </p>
              )}
            </section>
          </div>
        )}
      </main>

      <Footer />
      <CartDrawer />

      <ProductFormModal
        isOpen={isProductModalOpen}
        editingProduct={editingProduct}
        existingCustomCategories={customCategories}
        onClose={() => {
          setIsProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSaved={() => {
          void fetchProducts();
          void fetchDashboard(period);
        }}
      />

      <FeaturedProductsModal
        isOpen={isFeaturedModalOpen}
        allProducts={products}
        onClose={() => setIsFeaturedModalOpen(false)}
        onSaved={() => {
          void fetchProducts();
        }}
      />
    </div>
  );
}
