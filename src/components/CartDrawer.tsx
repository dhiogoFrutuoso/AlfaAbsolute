import { useEffect, useState } from 'react';
import {
  LogOut,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  clearCart,
  closeDrawer,
  removeFromCart,
  selectCartActiveTab,
  selectCartCount,
  selectCartItems,
  selectCartSubtotal,
  selectIsCartDrawerOpen,
  setActiveTab,
  updateQuantity,
} from '../store/cartSlice';
import { formatBRL } from '../utils/format';
import {
  buildCartWhatsAppUrl,
  getWhatsAppNumber,
  trackWhatsAppClick,
} from '../utils/whatsapp';
import './CartDrawer.css';

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const isOpen = useAppSelector(selectIsCartDrawerOpen);
  const activeTab = useAppSelector(selectCartActiveTab);
  const items = useAppSelector(selectCartItems);
  const cartCount = useAppSelector(selectCartCount);
  const subtotal = useAppSelector(selectCartSubtotal);

  const [whatsappNotice, setWhatsappNotice] = useState<string | null>(null);
  const hasWhatsApp = Boolean(getWhatsAppNumber());

  useEffect(() => {
    if (!isOpen) {
      setWhatsappNotice(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(closeDrawer());
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, dispatch]);

  if (!isOpen) return null;

  const handleWhatsAppCheckout = () => {
    if (items.length === 0) return;

    const url = buildCartWhatsAppUrl(
      items.map((item) => ({
        productId: item.productId,
        title: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      subtotal,
    );

    if (!url) {
      setWhatsappNotice(
        'O número oficial de WhatsApp ainda não foi configurado neste ambiente.',
      );
      return;
    }

    trackWhatsAppClick({
      productIds: items.map((item) => item.productId),
      source: 'cart',
    });

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="alfa-cart-overlay"
      onClick={() => dispatch(closeDrawer())}
      role="presentation"
    >
      <aside
        className="alfa-cart-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Minha Conta e Sacola ALFA"
      >
        <div className="alfa-cart-drawer__header">
          <div className="alfa-cart-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'account'}
              className={`alfa-cart-tab ${activeTab === 'account' ? 'is-active' : ''}`}
              onClick={() => dispatch(setActiveTab('account'))}
            >
              Minha Conta
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cart'}
              className={`alfa-cart-tab ${activeTab === 'cart' ? 'is-active' : ''}`}
              onClick={() => dispatch(setActiveTab('cart'))}
            >
              Sacola ({cartCount})
            </button>
          </div>

          <button
            type="button"
            className="alfa-cart-close"
            onClick={() => dispatch(closeDrawer())}
            aria-label="Fechar painel"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        {activeTab === 'account' ? (
          <div className="alfa-account-panel">
            {isLoading ? (
              <div className="alfa-account-card" role="status">
                <p className="alfa-account-card__eyebrow">ALFA ATELIER • CONTA</p>
                <p className="alfa-account-card__copy">Carregando sua sessão…</p>
              </div>
            ) : isAuthenticated && user ? (
              <div className="alfa-account-card">
                <div className="alfa-account-card__icon">
                  <UserCheck size={22} strokeWidth={1.5} />
                </div>
                <p className="alfa-account-card__eyebrow">
                  {isAdmin ? 'ALFA ATELIER • ADMINISTRADOR' : 'ALFA ATELIER • MEMBRO'}
                </p>
                <h2 className="alfa-account-card__title">{user.username}</h2>
                <p className="alfa-account-card__copy">{user.email}</p>

                <div className="alfa-account-card__actions">
                  {isAdmin && (
                    <button
                      type="button"
                      className="alfa-account-card__btn alfa-account-card__btn--wood"
                      onClick={() => {
                        dispatch(closeDrawer());
                        navigate('/escritorio');
                      }}
                    >
                      <ShieldCheck size={15} strokeWidth={1.6} aria-hidden="true" />
                      <span>Dashboard</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="alfa-account-card__btn alfa-account-card__btn--outline"
                    onClick={async () => {
                      await logout();
                      dispatch(closeDrawer());
                      navigate('/');
                    }}
                  >
                    <LogOut size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="alfa-account-card">
                <div className="alfa-account-card__icon">
                  <UserCheck size={22} strokeWidth={1.5} />
                </div>
                <p className="alfa-account-card__eyebrow">ALFA ATELIER • MINHA CONTA</p>
                <h2 className="alfa-account-card__title">Acesso Exclusivo ALFA</h2>
                <p className="alfa-account-card__copy">
                  Entre com sua conta ou cadastre-se para manter sua sessão ativa com
                  segurança na Alfa Absolute.
                </p>
                <div className="alfa-account-card__actions">
                  <button
                    type="button"
                    className="alfa-account-card__btn"
                    onClick={() => {
                      dispatch(closeDrawer());
                      navigate('/login');
                    }}
                  >
                    Entrar
                  </button>
                  <button
                    type="button"
                    className="alfa-account-card__btn alfa-account-card__btn--outline"
                    onClick={() => {
                      dispatch(closeDrawer());
                      navigate('/register');
                    }}
                  >
                    Criar conta
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : items.length === 0 ? (
          <div className="alfa-cart-empty">
            <p className="alfa-cart-empty__title">
              Você não tem nenhum produto na sua sacola
            </p>
            <p className="alfa-cart-empty__copy">
              Adicione seus produtos de interesse à sacola para enviar seu pedido organizado diretamente pelo WhatsApp.
            </p>
            <button
              type="button"
              className="alfa-cart-continue"
              onClick={() => dispatch(closeDrawer())}
            >
              Continuar explorando
            </button>
          </div>
        ) : (
          <>
            <ul className="alfa-cart-list">
              {items.map((item) => (
                <li key={`${item.productId}-${item.sku}`} className="alfa-cart-item">
                  <div className="alfa-cart-item__media">
                    {item.image ? (
                      <img src={item.image} alt={item.name} />
                    ) : null}
                  </div>

                  <div className="alfa-cart-item__details">
                    <div className="alfa-cart-item__top">
                      <div>
                        <h3 className="alfa-cart-item__title">{item.name}</h3>
                        <p className="alfa-cart-item__volume">
                          {formatBRL(item.unitPrice)} cada
                        </p>
                      </div>

                      <button
                        type="button"
                        className="alfa-cart-item__remove"
                        onClick={() =>
                          dispatch(
                            removeFromCart({
                              productId: item.productId,
                              sku: item.sku,
                            }),
                          )
                        }
                        aria-label={`Remover ${item.name}`}
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="alfa-cart-item__bottom">
                      <div className="alfa-qty-stepper">
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateQuantity({
                                productId: item.productId,
                                sku: item.sku,
                                quantity: item.quantity - 1,
                              }),
                            )
                          }
                          aria-label="Diminuir quantidade"
                        >
                          <Minus size={13} strokeWidth={1.6} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateQuantity({
                                productId: item.productId,
                                sku: item.sku,
                                quantity: item.quantity + 1,
                              }),
                            )
                          }
                          aria-label="Aumentar quantidade"
                        >
                          <Plus size={13} strokeWidth={1.6} />
                        </button>
                      </div>

                      <span className="alfa-cart-item__price">
                        {formatBRL(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="alfa-cart-footer">
              <div className="alfa-cart-subtotal">
                <span>Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'itens'})</span>
                <strong>{formatBRL(subtotal)}</strong>
              </div>
              <p className="alfa-cart-note">
                Ao finalizar, sua lista organizada será aberta no WhatsApp oficial da Alfa Absolute.
              </p>

              {whatsappNotice && (
                <p className="alfa-cart-note" role="status" style={{ color: 'var(--alfa-wood-dark)' }}>
                  {whatsappNotice}
                </p>
              )}

              <button
                type="button"
                className="alfa-cart-checkout-btn"
                onClick={handleWhatsAppCheckout}
                disabled={!hasWhatsApp}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  opacity: hasWhatsApp ? 1 : 0.6,
                }}
              >
                <MessageCircle size={16} strokeWidth={1.7} aria-hidden="true" />
                <span>Finalizar no WhatsApp</span>
              </button>

              <button
                type="button"
                className="alfa-cart-clear-link"
                onClick={() => dispatch(clearCart())}
                style={{
                  fontSize: 11,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'var(--alfa-text-muted)',
                  marginTop: 4,
                  textDecoration: 'underline',
                  textUnderlineOffset: 3,
                }}
              >
                Limpar sacola
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
