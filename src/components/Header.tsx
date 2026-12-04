import { useEffect, useState } from 'react';
import { LayoutDashboard, Search, ShoppingBag, User, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  resetCatalogFilters,
  selectIsNavDrawerOpen,
  selectIsSearchOpen,
  selectSearchQuery,
  setSearchOpen,
  setSearchQuery,
  toggleNavDrawer,
  toggleSearch,
} from '../store/catalogSlice';
import { openDrawer, selectCartCount } from '../store/cartSlice';
import './Header.css';

const ANNOUNCEMENTS = [
  {
    accent: 'EXCLUSIVO ONLINE',
    text: 'Presente ALFA Atelier em compras acima de R$ 1.299,00',
  },
  {
    accent: 'NOVA CRIAÇÃO',
    text: 'Descubra ALFA NOIR Elixir — intensidade amadeirada de longa duração',
  },
  {
    accent: 'CORTESIA ALFA',
    text: 'Amostras selecionadas e embalagem de assinatura em todos os pedidos',
  },
];

export function Header() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const cartCount = useAppSelector(selectCartCount);
  const isSearchOpen = useAppSelector(selectIsSearchOpen);
  const searchQuery = useAppSelector(selectSearchQuery);
  const isNavDrawerOpen = useAppSelector(selectIsNavDrawerOpen);

  const [promoIndex, setPromoIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPromoIndex((prev) => (prev + 1) % ANNOUNCEMENTS.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, []);

  const activePromo = ANNOUNCEMENTS[promoIndex];

  return (
    <header className="alfa-header">
      <div className="alfa-announcement" role="region" aria-label="Destaques ALFA">
        <p key={promoIndex} className="alfa-announcement__text">
          <span className="alfa-announcement__accent">{activePromo.accent}</span>
          <span className="alfa-announcement__sep" aria-hidden="true">
            •
          </span>
          <span>{activePromo.text}</span>
        </p>
      </div>

      <div className="alfa-navbar">
        <div className="alfa-navbar__left">
          <button
            type="button"
            className="alfa-hamburger"
            onClick={() => dispatch(toggleNavDrawer())}
            aria-label={isNavDrawerOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={isNavDrawerOpen}
          >
            <span className="alfa-hamburger__line" />
            <span className="alfa-hamburger__line" />
          </button>
        </div>

        <div className="alfa-navbar__center">
          <a
            href="/"
            className="alfa-wordmark"
            onClick={(e) => {
              e.preventDefault();
              dispatch(resetCatalogFilters());
              if (location.pathname !== '/') {
                navigate('/');
              } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            aria-label="ALFA — Voltar ao início do catálogo"
          >
            <img
              src="/images/alfa-logo.png"
              alt=""
              className="alfa-wordmark__logo"
              aria-hidden="true"
            />
            <span>ALFA</span>
          </a>
        </div>

        <div className="alfa-navbar__right">
          {isAuthenticated && user?.role === 'admin' && (
            <Link
              to="/escritorio"
              className={`alfa-dashboard-btn ${location.pathname === '/escritorio' ? 'is-active' : ''}`}
              aria-label="Acessar Dashboard Administrativo"
            >
              <LayoutDashboard size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>Dashboard</span>
            </Link>
          )}

          <button
            type="button"
            className={`alfa-icon-btn ${isSearchOpen ? 'is-active' : ''}`}
            onClick={() => dispatch(toggleSearch())}
            aria-label="Buscar produtos"
            aria-expanded={isSearchOpen}
          >
            <Search size={19} strokeWidth={1.5} />
          </button>

          <button
            type="button"
            className={`alfa-icon-btn ${isAuthenticated ? 'is-active' : ''}`}
            onClick={() => dispatch(openDrawer('account'))}
            aria-label={isAuthenticated && user ? `Minha Conta (${user.username})` : 'Minha Conta'}
          >
            <User size={19} strokeWidth={1.5} />
          </button>

          <button
            type="button"
            className="alfa-icon-btn alfa-bag-btn"
            onClick={() => dispatch(openDrawer('cart'))}
            aria-label={`Sacola com ${cartCount} ${cartCount === 1 ? 'item' : 'itens'}`}
          >
            <ShoppingBag size={19} strokeWidth={1.5} />
            {cartCount > 0 && (
              <span className="alfa-bag-badge" aria-hidden="true">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {isSearchOpen && (
        <div className="alfa-search-bar" role="search">
          <div className="alfa-search-bar__inner">
            <Search size={16} strokeWidth={1.5} className="alfa-search-bar__icon" />
            <input
              type="search"
              className="alfa-search-bar__input"
              placeholder="Buscar produtos, ofertas ou combos..."
              value={searchQuery}
              onChange={(e) => {
                dispatch(setSearchQuery(e.target.value));
                if (location.pathname !== '/') {
                  navigate('/');
                }
              }}
              autoFocus
              aria-label="Buscar produtos na Alfa Absolute"
            />
            {searchQuery && (
              <button
                type="button"
                className="alfa-search-bar__clear"
                onClick={() => dispatch(setSearchQuery(''))}
                aria-label="Limpar busca"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              className="alfa-search-bar__close"
              onClick={() => dispatch(setSearchOpen(false))}
              aria-label="Fechar busca"
            >
              <X size={17} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
