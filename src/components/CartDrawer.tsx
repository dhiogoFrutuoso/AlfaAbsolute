import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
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
import './CartDrawer.css';

const FREE_GIFT_THRESHOLD = 1299;

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const isOpen = useAppSelector(selectIsCartDrawerOpen);
  const activeTab = useAppSelector(selectCartActiveTab);
  const items = useAppSelector(selectCartItems);
  const cartCount = useAppSelector(selectCartCount);
  const subtotal = useAppSelector(selectCartSubtotal);

  const [checkoutDone, setCheckoutDone] = useState<{
    total: number;
    count: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCheckoutDone(null);
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(closeDrawer());
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, dispatch]);

  if (!isOpen) return null;

  const progressRatio = Math.min(100, Math.round((subtotal / FREE_GIFT_THRESHOLD) * 100));
  const remainingForGift = Math.max(0, FREE_GIFT_THRESHOLD - subtotal);

  const handleCheckout = () => {
    setCheckoutDone({ total: subtotal, count: cartCount });
    dispatch(clearCart());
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
                        navigate('/admin');
                      }}
                    >
                      <ShieldCheck size={15} strokeWidth={1.6} aria-hidden="true" />
                      <span>Painel Admin</span>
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
                  segurança no ALFA Atelier.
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
        ) : checkoutDone ? (
          <div className="alfa-cart-empty">
            <CheckCircle2 size={36} strokeWidth={1.4} className="alfa-checkout-icon" />
            <h2 className="alfa-cart-empty__title">Pedido Confirmado</h2>
            <p className="alfa-cart-empty__copy">
              Recebemos sua seleção de {checkoutDone.count}{' '}
              {checkoutDone.count === 1 ? 'item' : 'itens'} no total de{' '}
              <strong>{formatBRL(checkoutDone.total)}</strong>. Suas fragrâncias serão
              preparadas em embalagem exclusiva ALFA Atelier.
            </p>
            <button
              type="button"
              className="alfa-cart-continue"
              onClick={() => {
                setCheckoutDone(null);
                dispatch(closeDrawer());
              }}
            >
              Continue comprando
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="alfa-cart-empty">
            <p className="alfa-cart-empty__title">
              Você não tem nenhum produto na sua sacola
            </p>
            <p className="alfa-cart-empty__copy">
              Explore a coleção de fragrâncias amadeiradas ALFA e escolha seu próximo rastro.
            </p>
            <button
              type="button"
              className="alfa-cart-continue"
              onClick={() => dispatch(closeDrawer())}
            >
              Continue comprando
            </button>
          </div>
        ) : (
          <>
            <div className="alfa-cart-gift">
              <div className="alfa-cart-gift__row">
                <span>
                  {remainingForGift === 0
                    ? 'Você desbloqueou o Presente ALFA Atelier.'
                    : `Faltam ${formatBRL(remainingForGift)} para o Presente ALFA Atelier (${formatBRL(FREE_GIFT_THRESHOLD)}).`}
                </span>
                <span className="alfa-cart-gift__pct">{progressRatio}%</span>
              </div>
              <div className="alfa-cart-gift__track" aria-hidden="true">
                <div
                  className="alfa-cart-gift__fill"
                  style={{ width: `${progressRatio}%` }}
                />
              </div>
            </div>

            <ul className="alfa-cart-list">
              {items.map((item) => (
                <li key={`${item.productId}-${item.sku}`} className="alfa-cart-item">
                  <div className="alfa-cart-item__media">
                    <img
                      src={item.image}
                      alt={`${item.name} ${item.concentration}`}
                    />
                  </div>

                  <div className="alfa-cart-item__details">
                    <div className="alfa-cart-item__top">
                      <div>
                        <h3 className="alfa-cart-item__title">
                          {item.name}{' '}
                          <span className="alfa-cart-item__conc">
                            {item.concentration}
                          </span>
                        </h3>
                        <p className="alfa-cart-item__volume">{item.volumeLabel}</p>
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
                        aria-label={`Remover ${item.name} ${item.volumeLabel}`}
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
                <span>Subtotal</span>
                <strong>{formatBRL(subtotal)}</strong>
              </div>
              <p className="alfa-cart-note">
                Frete e amostras cortesia calculados na etapa seguinte.
              </p>
              <button
                type="button"
                className="alfa-cart-checkout-btn"
                onClick={handleCheckout}
              >
                Finalizar compra
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
