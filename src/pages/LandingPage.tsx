import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BenefitsBar } from '../components/BenefitsBar';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { NavDrawer } from '../components/NavDrawer';
import { ProductCarousel } from '../components/ProductCarousel';
import { StorefrontCard } from '../components/StorefrontCard';
import { useAuth } from '../context/useAuth';
import { apiRequest } from '../services/api';
import { syncCartWithLiveProducts } from '../store/cartSlice';
import { selectSearchQuery, setSearchQuery } from '../store/catalogSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import type { LandingResponse } from '../types/storefront';
import { trackPageVisit } from '../utils/whatsapp';
import './LandingPage.css';

type LandingSort = 'relevance' | 'price-asc' | 'price-desc' | 'discount' | 'newest';

export function LandingPage() {
  const dispatch = useAppDispatch();
  const { isAdmin } = useAuth();
  const headerSearch = useAppSelector(selectSearchQuery);

  const [landing, setLanding] = useState<LandingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<LandingSort>('relevance');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    trackPageVisit('/');
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    apiRequest<LandingResponse>('/api/landing', {
      method: 'GET',
      skipAutoRefresh: true,
    })
      .then((data) => {
        if (!active) return;
        setLanding(data);
        setErrorMessage(null);
        dispatch(syncCartWithLiveProducts(data.allProducts));
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('Não foi possível carregar o catálogo no momento.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  const hasActiveFilter = Boolean(
    headerSearch.trim() ||
      selectedCategory !== 'all' ||
      minPrice.trim() ||
      maxPrice.trim() ||
      sortBy !== 'relevance',
  );

  const filteredProducts = useMemo(() => {
    if (!landing) return [];
    const q = headerSearch.trim().toLowerCase();
    const min = minPrice.trim() ? Number(minPrice.replace(',', '.')) : null;
    const max = maxPrice.trim() ? Number(maxPrice.replace(',', '.')) : null;

    let pool = landing.allProducts;

    if (selectedCategory !== 'all') {
      const cat = landing.categories.find((c) => c.key === selectedCategory);
      pool = cat ? cat.products : [];
    }

    const matched = pool.filter((product) => {
      if (q) {
        const hay = `${product.title} ${product.description} ${product.customCategoryName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (min !== null && !Number.isNaN(min) && product.price < min) return false;
      if (max !== null && !Number.isNaN(max) && product.price > max) return false;
      return true;
    });

    const sorted = [...matched];
    switch (sortBy) {
      case 'price-asc':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'discount':
        sorted.sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0));
        break;
      case 'newest':
        sorted.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        break;
      default:
        break;
    }

    return sorted;
  }, [landing, headerSearch, selectedCategory, minPrice, maxPrice, sortBy]);

  const clearAllFilters = () => {
    dispatch(setSearchQuery(''));
    setSelectedCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('relevance');
  };

  return (
    <div id="top" className="alfa-page">
      <Header />
      <NavDrawer />

      <main className="alfa-main">
        {/* Instant Search & Quick Filters Bar */}
        <section className="alfa-landing-toolbar" aria-label="Busca e filtros do catálogo">
          <div className="alfa-landing-toolbar__top">
            <div className="alfa-landing-search">
              <Search size={16} strokeWidth={1.6} className="alfa-landing-search__icon" aria-hidden="true" />
              <input
                type="search"
                value={headerSearch}
                onChange={(e) => dispatch(setSearchQuery(e.target.value))}
                placeholder="Buscar produto, oferta, combo ou categoria..."
                className="alfa-landing-search__input"
                aria-label="Buscar produtos"
              />
              {headerSearch && (
                <button
                  type="button"
                  className="alfa-landing-search__clear"
                  onClick={() => dispatch(setSearchQuery(''))}
                  aria-label="Limpar texto da busca"
                >
                  <X size={15} strokeWidth={1.6} />
                </button>
              )}
            </div>

            <div className="alfa-landing-toolbar__controls">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LandingSort)}
                className="alfa-landing-select"
                aria-label="Ordenar produtos"
              >
                <option value="relevance">Ordenar: Relevância</option>
                <option value="price-asc">Menor preço</option>
                <option value="price-desc">Maior preço</option>
                <option value="discount">Maior desconto</option>
                <option value="newest">Mais recentes</option>
              </select>

              <button
                type="button"
                className={`alfa-landing-filter-toggle ${showFilters ? 'is-active' : ''}`}
                onClick={() => setShowFilters((prev) => !prev)}
                aria-expanded={showFilters}
              >
                <SlidersHorizontal size={14} strokeWidth={1.6} aria-hidden="true" />
                <span>Filtros</span>
              </button>

              {hasActiveFilter && (
                <button
                  type="button"
                  className="alfa-landing-clear-btn"
                  onClick={clearAllFilters}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>

          {(showFilters || (landing && landing.categories.length > 0)) && (
            <div className="alfa-landing-chips-wrap">
              {landing && landing.categories.length > 0 && (
                <div className="alfa-landing-chips" role="tablist" aria-label="Categorias">
                  <button
                    type="button"
                    className={`alfa-chip ${selectedCategory === 'all' ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategory('all')}
                  >
                    Todas
                  </button>
                  {landing.categories.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      className={`alfa-chip ${selectedCategory === cat.key ? 'is-active' : ''}`}
                      onClick={() => setSelectedCategory(cat.key)}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}

              {showFilters && (
                <div className="alfa-landing-price-range">
                  <label className="alfa-price-input-group">
                    <span>Mín (R$)</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                    />
                  </label>
                  <label className="alfa-price-input-group">
                    <span>Máx (R$)</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Sem limite"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </section>

        {isLoading ? (
          <div className="alfa-landing-state" role="status">
            <Loader2 size={24} strokeWidth={1.6} className="alfa-spin" aria-hidden="true" />
            <p>Carregando catálogo Alfa Absolute…</p>
          </div>
        ) : errorMessage ? (
          <div className="alfa-landing-state" role="alert">
            <p>{errorMessage}</p>
          </div>
        ) : !landing || landing.allProducts.length === 0 ? (
          <div className="alfa-landing-state">
            <p className="alfa-landing-state__eyebrow">ALFA ABSOLUTE</p>
            <h1 className="alfa-landing-state__title">Catálogo em preparação</h1>
            <p className="alfa-landing-state__copy">
              Novos produtos, ofertas e combos exclusivos serão publicados em breve.
            </p>
            {isAdmin && (
              <Link to="/escritorio" className="alfa-landing-admin-cta">
                Postar primeiro produto no Dashboard
              </Link>
            )}
          </div>
        ) : hasActiveFilter ? (
          <section className="alfa-filtered-section" aria-label="Resultados da busca">
            <div className="alfa-filtered-header">
              <div>
                <p className="alfa-carousel-eyebrow">RESULTADOS FILTRADOS</p>
                <h1 className="alfa-carousel-title">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
                </h1>
              </div>
              <button
                type="button"
                className="alfa-landing-clear-btn"
                onClick={clearAllFilters}
              >
                Limpar filtros
              </button>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="alfa-landing-state">
                <p className="alfa-landing-state__copy">
                  Nenhum produto corresponde aos filtros atuais.
                </p>
                <button
                  type="button"
                  className="alfa-landing-admin-cta"
                  onClick={clearAllFilters}
                >
                  Ver todos os produtos
                </button>
              </div>
            ) : (
              <div className="alfa-store-grid">
                {filteredProducts.map((product) => (
                  <StorefrontCard key={product._id} product={product} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* 4.1. Bloco de Destaque no Topo (Ofertas e Combos) — Oculto se vazio */}
            {landing.highlights.length > 0 && (
              <section className="alfa-highlights-hero" aria-label="Ofertas e Combos em Destaque">
                <div className="alfa-highlights-hero__intro">
                  <span className="alfa-highlights-pill">
                    <Sparkles size={13} strokeWidth={1.6} aria-hidden="true" />
                    <span>SELEÇÃO ESPECIAL • TEMPO LIMITADO</span>
                  </span>
                  <h1 className="alfa-highlights-hero__title">Ofertas &amp; Combos Exclusivos</h1>
                  <p className="alfa-highlights-hero__copy">
                    Condições especiais selecionadas pela Alfa Absolute. Peça direto pelo WhatsApp ou monte sua sacola.
                  </p>
                </div>

                <div className="alfa-highlights-grid">
                  {landing.highlights.map((product) => (
                    <StorefrontCard key={product._id} product={product} highlight />
                  ))}
                </div>
              </section>
            )}

            {/* 4.3. Seção de Produtos Principais (ordem do drag-and-drop) */}
            {landing.featured.length > 0 && (
              <section className="alfa-featured-section" aria-label="Produtos Principais">
                <div className="alfa-section-heading">
                  <p className="alfa-carousel-eyebrow">CURADORIA ALFA</p>
                  <h2 className="alfa-carousel-title">Produtos Principais</h2>
                </div>

                <div className="alfa-store-grid">
                  {landing.featured.map((product) => (
                    <StorefrontCard key={product._id} product={product} />
                  ))}
                </div>
              </section>
            )}

            {/* 4.4. Carrosséis Dinâmicos por Categoria */}
            {landing.categories.map((category) => (
              <ProductCarousel
                key={category.key}
                eyebrow={
                  category.type === 'offer'
                    ? 'OPORTUNIDADES'
                    : category.type === 'combo'
                      ? 'CONJUNTOS ESPECIAIS'
                      : 'CATEGORIA'
                }
                title={category.name}
                products={category.products}
              />
            ))}
          </>
        )}

        <BenefitsBar />
      </main>

      <Footer />
      <CartDrawer />
    </div>
  );
}
