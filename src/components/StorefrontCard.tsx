import { Clock, MessageCircle, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { addToCart } from '../store/cartSlice';
import { useAppDispatch } from '../store/hooks';
import type { PublicProduct } from '../types/storefront';
import { formatBRL } from '../utils/format';
import {
  buildProductWhatsAppUrl,
  trackWhatsAppClick,
} from '../utils/whatsapp';
import './StorefrontCard.css';

interface StorefrontCardProps {
  product: PublicProduct;
  highlight?: boolean;
}

function getCategoryLabel(product: PublicProduct): string {
  if (product.categoryType === 'combo_offer') return 'Combo + Oferta';
  if (product.categoryType === 'offer') return 'Oferta';
  if (product.categoryType === 'combo') return 'Combo';
  return product.customCategoryName || 'Catálogo';
}

function formatExpiration(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function StorefrontCard({ product, highlight = false }: StorefrontCardProps) {
  const dispatch = useAppDispatch();
  const isSoldOut = product.status === 'sold_out';
  const coverImage = product.images[0] ?? '';
  const whatsappUrl = buildProductWhatsAppUrl(product);

  const handleAddToBag = () => {
    if (isSoldOut) return;
    dispatch(
      addToCart({
        item: {
          productId: product._id,
          sku: product._id,
          name: product.title,
          concentration: getCategoryLabel(product),
          volumeLabel: getCategoryLabel(product),
          unitPrice: product.price,
          image: coverImage,
        },
        openCartDrawer: true,
      }),
    );
  };

  const handleWhatsAppOrder = () => {
    if (isSoldOut || !whatsappUrl) return;
    trackWhatsAppClick({ productId: product._id, source: 'product' });
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <article className={`alfa-store-card ${highlight ? 'is-highlight' : ''} ${isSoldOut ? 'is-sold-out' : ''}`}>
      <Link to={`/produto/${product._id}`} className="alfa-store-card__media">
        <div className="alfa-store-card__badges">
          {isSoldOut ? (
            <span className="alfa-store-badge alfa-store-badge--soldout">Esgotado</span>
          ) : (
            <>
              <span className="alfa-store-badge">{getCategoryLabel(product)}</span>
              {product.discountPercent && product.discountPercent > 0 ? (
                <span className="alfa-store-badge alfa-store-badge--discount">
                  -{product.discountPercent}% OFF
                </span>
              ) : null}
            </>
          )}
        </div>

        {coverImage ? (
          <img
            src={coverImage}
            alt={product.title}
            className="alfa-store-card__img"
            loading="lazy"
          />
        ) : (
          <div className="alfa-store-card__placeholder">
            <img
              src="/images/alfa-logo.png"
              alt="Alfa Absolute"
              style={{ width: 64, height: 64, objectFit: 'contain', opacity: 0.7 }}
            />
          </div>
        )}
      </Link>

      <div className="alfa-store-card__body">
        <Link to={`/produto/${product._id}`} className="alfa-store-card__title">
          {product.title}
        </Link>

        <p className="alfa-store-card__desc">{product.description}</p>

        {product.isOffer && product.offerExpiresAt && !isSoldOut && (
          <p className="alfa-store-card__expiry">
            <Clock size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>Oferta válida até {formatExpiration(product.offerExpiresAt)}</span>
          </p>
        )}

        <div className="alfa-store-card__pricing">
          {product.originalPrice && product.originalPrice > product.price ? (
            <span className="alfa-store-card__old-price">
              De {formatBRL(product.originalPrice)}
            </span>
          ) : null}
          <strong className="alfa-store-card__price">
            {product.originalPrice && product.originalPrice > product.price ? 'Por ' : ''}
            {formatBRL(product.price)}
          </strong>
        </div>

        <div className="alfa-store-card__actions">
          <button
            type="button"
            className="alfa-store-btn alfa-store-btn--primary"
            onClick={handleWhatsAppOrder}
            disabled={isSoldOut || !whatsappUrl}
            title={
              isSoldOut
                ? 'Produto esgotado'
                : !whatsappUrl
                  ? 'WhatsApp em configuração'
                  : 'Pedir no WhatsApp'
            }
          >
            <MessageCircle size={14} strokeWidth={1.7} aria-hidden="true" />
            <span>{isSoldOut ? 'Esgotado' : 'Pedir no WhatsApp'}</span>
          </button>

          <button
            type="button"
            className="alfa-store-btn alfa-store-btn--secondary"
            onClick={handleAddToBag}
            disabled={isSoldOut}
            aria-label={`Adicionar ${product.title} à sacola`}
          >
            <ShoppingBag size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>Sacola</span>
          </button>
        </div>
      </div>
    </article>
  );
}
