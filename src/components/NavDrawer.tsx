import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  resetCatalogFilters,
  selectIsNavDrawerOpen,
  setNavDrawerOpen,
  setSearchQuery,
  setSelectedSubcategory,
  setSortBy,
} from '../store/catalogSlice';
import { openDrawer } from '../store/cartSlice';
import type { SubcategoryId } from '../types/fragrance';
import './NavDrawer.css';

interface IconicTile {
  subcategory: SubcategoryId;
  title: string;
  subtitle: string;
  image: string;
}

const ICONIC_TILES: IconicTile[] = [
  {
    subcategory: 'Alfa Absolute',
    title: 'Alfa Absolute',
    subtitle: 'Carvalho & Bergamota',
    image: '/images/alfa-absolute-edp.jpg',
  },
  {
    subcategory: 'Alfa Noir',
    title: 'Alfa Noir',
    subtitle: 'Cardamomo & Oud',
    image: '/images/alfa-noir-elixir.jpg',
  },
  {
    subcategory: 'Alfa Cedro',
    title: 'Alfa Cedro',
    subtitle: 'Cedro do Atlas & Figo',
    image: '/images/alfa-cedro-edt.jpg',
  },
  {
    subcategory: 'Alfa Vetiver',
    title: 'Alfa Vetiver',
    subtitle: 'Vetiver & Sândalo',
    image: '/images/alfa-vetiver-parfum.jpg',
  },
];

export function NavDrawer() {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(selectIsNavDrawerOpen);
  const [view, setView] = useState<'root' | 'fragrances'>('root');

  useEffect(() => {
    if (!isOpen) {
      setView('root');
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(setNavDrawerOpen(false));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, dispatch]);

  if (!isOpen) return null;

  const closeMenu = () => dispatch(setNavDrawerOpen(false));

  const handleSelectSubcategory = (subcategory: SubcategoryId) => {
    dispatch(setSearchQuery(''));
    dispatch(setSelectedSubcategory(subcategory));
    closeMenu();
  };

  return (
    <div
      className="alfa-nav-overlay"
      onClick={closeMenu}
      role="presentation"
    >
      <aside
        className={`alfa-nav-drawer ${view === 'fragrances' ? 'is-expanded' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Menu de navegação ALFA"
      >
        <div className="alfa-nav-drawer__header">
          {view === 'fragrances' ? (
            <button
              type="button"
              className="alfa-nav-back"
              onClick={() => setView('root')}
              aria-label="Voltar ao menu principal"
            >
              <ChevronLeft size={18} strokeWidth={1.5} />
              <span>Fragrâncias</span>
            </button>
          ) : (
            <span className="alfa-nav-brand">
              <img
                src="/images/alfa-logo.png"
                alt=""
                className="alfa-nav-brand__logo"
                aria-hidden="true"
              />
              <span>ALFA ATELIER</span>
            </span>
          )}

          <button
            type="button"
            className="alfa-nav-close"
            onClick={closeMenu}
            aria-label="Fechar menu"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        {view === 'root' ? (
          <div className="alfa-nav-body">
            <nav aria-label="Categorias principais">
              <ul className="alfa-nav-list">
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link is-wood"
                    onClick={() => {
                      dispatch(resetCatalogFilters());
                      closeMenu();
                    }}
                  >
                    <span>Alfa Coleção Amadeirada</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link"
                    onClick={() => {
                      dispatch(resetCatalogFilters());
                      dispatch(setSortBy('newest'));
                      closeMenu();
                    }}
                  >
                    <span>Novidades</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link"
                    onClick={() => setView('fragrances')}
                  >
                    <span>Fragrâncias</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link"
                    onClick={() => {
                      dispatch(setSelectedSubcategory(null));
                      dispatch(setSearchQuery('Banho'));
                      closeMenu();
                    }}
                  >
                    <span>Corpo &amp; Banho</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link"
                    onClick={() => {
                      dispatch(resetCatalogFilters());
                      closeMenu();
                    }}
                  >
                    <span>Presentes &amp; Personalização</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link"
                    onClick={closeMenu}
                  >
                    <span>Atelier Alfa</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="alfa-nav-link"
                    onClick={closeMenu}
                  >
                    <span>Nossos Compromissos</span>
                    <ChevronRight size={16} strokeWidth={1.4} />
                  </button>
                </li>
              </ul>
            </nav>

            <div className="alfa-nav-footer">
              <button
                type="button"
                className="alfa-nav-utility"
                onClick={() => {
                  closeMenu();
                  dispatch(openDrawer('account'));
                }}
              >
                Minha Conta
              </button>
              <a
                href="#footer"
                className="alfa-nav-utility"
                onClick={closeMenu}
              >
                Boutiques ALFA
              </a>
              <a
                href="#footer"
                className="alfa-nav-utility"
                onClick={closeMenu}
              >
                Atendimento ao Cliente
              </a>
            </div>
          </div>
        ) : (
          <div className="alfa-nav-mega">
            <div className="alfa-nav-mega__section">
              <p className="alfa-nav-mega__eyebrow">ICONICS</p>
              <div className="alfa-nav-iconics">
                {ICONIC_TILES.map((tile) => (
                  <button
                    key={tile.subcategory}
                    type="button"
                    className="alfa-iconic-tile"
                    onClick={() => handleSelectSubcategory(tile.subcategory)}
                  >
                    <div className="alfa-iconic-tile__media">
                      <img src={tile.image} alt={tile.title} />
                    </div>
                    <span className="alfa-iconic-tile__title">{tile.title}</span>
                    <span className="alfa-iconic-tile__sub">{tile.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="alfa-nav-mega__links">
              <button
                type="button"
                className="alfa-nav-mega__all"
                onClick={() => {
                  dispatch(resetCatalogFilters());
                  closeMenu();
                }}
              >
                Ver todas as Fragrâncias Masculinas
              </button>
              <button
                type="button"
                className="alfa-nav-mega__sublink"
                onClick={() => {
                  dispatch(setSelectedSubcategory(null));
                  dispatch(setSortBy('bestsellers'));
                  closeMenu();
                }}
              >
                Mais Vendidos da Casa ALFA
              </button>
              <button
                type="button"
                className="alfa-nav-mega__sublink"
                onClick={() => {
                  dispatch(setSelectedSubcategory(null));
                  dispatch(setSearchQuery('Elixir'));
                  closeMenu();
                }}
              >
                Coleção Alta Concentração &amp; Elixir
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
