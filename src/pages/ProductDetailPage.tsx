import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  ShoppingBag,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { NavDrawer } from '../components/NavDrawer';
import { apiRequest } from '../services/api';
import { addToCart } from '../store/cartSlice';
import { useAppDispatch } from '../store/hooks';
import type { PublicProduct } from '../types/storefront';
import { formatBRL } from '../utils/format';
import {
  buildProductWhatsAppUrl,
  trackPageVisit,
  trackWhatsAppClick,
} from '../utils/whatsapp';
import './ProductDetailPage.css';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    trackPageVisit(`/produto/${id}`);
  }, [id]);

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    setNotFound(false);

    apiRequest<{ product: PublicProduct }>(`/api/products/${encodeURIComponent(id)}`, {
      method: 'GET',
      skipAutoRefresh: true,
    })
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setActiveImageIndex(0);
        document.title = `${data.product.title} — ${formatBRL(data.product.price)} | Alfa Absolute`;
      })
      .catch(() => {
        if (!active) return;
        setNotFound(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/produto/${product?._id ?? id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleAddToCart = () => {
    if (!product || product.status !== 'active') return;
    dispatch(
      addToCart({
        item: {
          productId: product._id,
          sku: product._id,
          name: product.title,
          concentration: product.isCombo ? 'Combo' : product.isOffer ? 'Oferta' : '',
          volumeLabel: product.customCategoryName || 'Alfa Absolute',
          unitPrice: product.price,
          image: product.images[0] ?? '',
        },
        openCartDrawer: true,
      }),
    );
  };

  const whatsappUrl = product ? buildProductWhatsAppUrl(product) : null;
  const isSoldOut = product?.status === 'sold_out';

  const handleWhatsApp = () => {
    if (!product || isSoldOut || !whatsappUrl) return;
    trackWhatsAppClick({ productId: product._id, source: 'product' });
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div id="top" className="alfa-page">
      <Header />
      <NavDrawer />

      <main className="alfa-product-detail-main">
        <div className="alfa-product-detail-nav">
          <Link to="/" className="alfa-product-detail-back">
            <ArrowLeft size={15} strokeWidth={1.6} />
            <span>Voltar ao catálogo</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="alfa-landing-state" role="status">
            <Loader2 size={24} strokeWidth={1.6} className="alfa-spin" aria-hidden="true" />
            <p>Carregando detalhes do produto…</p>
          </div>
        ) : notFound || !product ? (
          <div className="alfa-landing-state">
            <h1 className="alfa-landing-state__title">Produto indisponível</h1>
            <p className="alfa-landing-state__copy">
              Este item pode ter sido pausado ou removido do catálogo.
            </p>
            <Link to="/" className="alfa-landing-admin-cta">
              Explorar catálogo
            </Link>
          </div>
        ) : (
          <div className="alfa-product-detail-grid">
            <div className="alfa-product-gallery">
              <div className="alfa-product-gallery__main">
                {product.images[activeImageIndex] ? (
                  <img
                    src={product.images[activeImageIndex]}
                    alt={product.title}
                    className="alfa-product-gallery__img"
                  />
                ) : null}
              </div>

              {product.images.length > 1 && (
                <div className="alfa-product-gallery__thumbs">
                  {product.images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`alfa-product-thumb ${idx === activeImageIndex ? 'is-active' : ''}`}
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`Ver imagem ${idx + 1}`}
                    >
                      <img src={img} alt={`${product.title} ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="alfa-product-info">
              <div className="alfa-product-info__badges">
                {isSoldOut ? (
                  <span className="alfa-store-badge alfa-store-badge--soldout">Esgotado</span>
                ) : (
                  <>
                    {product.isOffer && <span className="alfa-store-badge">Oferta</span>}
                    {product.isCombo && <span className="alfa-store-badge">Combo</span>}
                    {product.customCategoryName && (
                      <span className="alfa-store-badge">{product.customCategoryName}</span>
                    )}
                    {product.discountPercent && product.discountPercent > 0 ? (
                      <span className="alfa-store-badge alfa-store-badge--discount">
                        -{product.discountPercent}% OFF
                      </span>
                    ) : null}
                  </>
                )}
              </div>

              <h1 className="alfa-product-info__title">{product.title}</h1>

              <div className="alfa-product-info__pricing">
                {product.originalPrice && product.originalPrice > product.price ? (
                  <span className="alfa-product-info__old">
                    De {formatBRL(product.originalPrice)}
                  </span>
                ) : null}
                <strong className="alfa-product-info__price">
                  {product.originalPrice && product.originalPrice > product.price ? 'Por ' : ''}
                  {formatBRL(product.price)}
                </strong>
              </div>

              {product.isOffer && product.offerExpiresAt && !isSoldOut && (
                <p className="alfa-product-info__expiry">
                  <Clock size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span>
                    Oferta válida até{' '}
                    {new Date(product.offerExpiresAt).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </p>
              )}

              <p className="alfa-product-info__desc">{product.description}</p>

              <div className="alfa-product-info__actions">
                <button
                  type="button"
                  className="alfa-product-cta alfa-product-cta--primary"
                  onClick={handleWhatsApp}
                  disabled={isSoldOut || !whatsappUrl}
                >
                  <MessageCircle size={17} strokeWidth={1.7} aria-hidden="true" />
                  <span>{isSoldOut ? 'Produto Esgotado' : 'Pedir no WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  className="alfa-product-cta alfa-product-cta--secondary"
                  onClick={handleAddToCart}
                  disabled={isSoldOut}
                >
                  <ShoppingBag size={17} strokeWidth={1.6} aria-hidden="true" />
                  <span>Adicionar à sacola</span>
                </button>

                <button
                  type="button"
                  className="alfa-product-share-btn"
                  onClick={() => void handleCopyLink()}
                >
                  {copied ? (
                    <>
                      <Check size={15} strokeWidth={1.8} aria-hidden="true" />
                      <span>Link copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={15} strokeWidth={1.6} aria-hidden="true" />
                      <span>Copiar link para compartilhar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
      <CartDrawer />
    </div>
  );
}
