import { ShoppingBag } from 'lucide-react';
import { useAppDispatch } from '../store/hooks';
import { openQuickBuy } from '../store/cartSlice';
import type { Product } from '../types/fragrance';
import { formatBRL } from '../utils/format';

interface ProductCardProps {
  product: Product;
}

function IntensitySquares({ intensity }: { intensity: NonNullable<Product['intensity']> }) {
  const squares = [1, 2, 3, 4];

  return (
    <div className="alfa-intensity" aria-label={`Intensidade ${intensity} de 4`}>
      <span className="alfa-intensity__label">Intensidade</span>
      <span className="alfa-intensity__squares" aria-hidden="true">
        {squares.map((step) => {
          if (intensity >= step) {
            return <span key={step} className="alfa-intensity__sq is-filled" />;
          }
          if (intensity >= step - 0.5) {
            return <span key={step} className="alfa-intensity__sq is-half" />;
          }
          return <span key={step} className="alfa-intensity__sq" />;
        })}
      </span>
    </div>
  );
}

export function ProductCard({ product }: ProductCardProps) {
  const dispatch = useAppDispatch();
  const baseVolume = product.volumes[0];

  return (
    <article className="alfa-card">
      <div className="alfa-card__media">
        {product.badge && <span className="alfa-card__badge">{product.badge}</span>}

        <img
          src={product.image}
          alt={`${product.name} ${product.concentration}`}
          className="alfa-card__img"
          loading="lazy"
        />

        <button
          type="button"
          className="alfa-quick-buy-btn"
          onClick={() => dispatch(openQuickBuy(product.id))}
          aria-label={`Comprar ${product.name} ${product.concentration}`}
        >
          <ShoppingBag size={15} strokeWidth={1.6} className="alfa-quick-buy-btn__icon" />
          <span className="alfa-quick-buy-btn__label">Comprar</span>
        </button>
      </div>

      <div className="alfa-card__body">
        <h3 className="alfa-card__title">
          {product.name}{' '}
          <span className="alfa-card__concentration">{product.concentration}</span>
        </h3>

        <p className="alfa-card__notes">{product.olfactoryNotes}</p>

        {product.intensity && <IntensitySquares intensity={product.intensity} />}

        {baseVolume && (
          <p className="alfa-card__price">
            {baseVolume.originalPrice && baseVolume.originalPrice > baseVolume.price && (
              <span className="alfa-card__price-old">
                {formatBRL(baseVolume.originalPrice)}
              </span>
            )}
            <span>{formatBRL(baseVolume.price)}</span>
          </p>
        )}
      </div>
    </article>
  );
}
