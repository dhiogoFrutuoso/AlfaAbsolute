import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { selectAllProducts } from '../store/catalogSlice';
import {
  addToCart,
  closeQuickBuy,
  selectQuickBuyProductId,
} from '../store/cartSlice';
import { formatBRL } from '../utils/format';
import './QuickBuyModal.css';

export function QuickBuyModal() {
  const dispatch = useAppDispatch();
  const quickBuyProductId = useAppSelector(selectQuickBuyProductId);
  const products = useAppSelector(selectAllProducts);

  const product = products.find((p) => p.id === quickBuyProductId) ?? null;
  const [selectedSku, setSelectedSku] = useState<string>('');

  useEffect(() => {
    if (product && product.volumes.length > 0) {
      const defaultVolume =
        product.volumes.find((v) => v.label === '100 ml') ?? product.volumes[0];
      setSelectedSku(defaultVolume.sku);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(closeQuickBuy());
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [product, dispatch]);

  if (!product) return null;

  const activeVolume =
    product.volumes.find((v) => v.sku === selectedSku) ?? product.volumes[0];

  const handleConfirm = () => {
    if (!activeVolume) return;

    dispatch(
      addToCart({
        item: {
          productId: product.id,
          sku: activeVolume.sku,
          name: product.name,
          concentration: product.concentration,
          volumeLabel: activeVolume.label,
          unitPrice: activeVolume.price,
          image: product.image,
        },
        openCartDrawer: true,
      }),
    );
    dispatch(closeQuickBuy());
  };

  return (
    <div
      className="alfa-quickbuy-overlay"
      onClick={() => dispatch(closeQuickBuy())}
      role="presentation"
    >
      <aside
        className="alfa-quickbuy-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Compra rápida: ${product.name}`}
      >
        <div className="alfa-quickbuy__header">
          <span className="alfa-quickbuy__eyebrow">SELEÇÃO ALFA ATELIER</span>
          <button
            type="button"
            className="alfa-quickbuy__close"
            onClick={() => dispatch(closeQuickBuy())}
            aria-label="Fechar janela de compra rápida"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="alfa-quickbuy__content">
          <div className="alfa-quickbuy__media">
            {product.badge && (
              <span className="alfa-quickbuy__badge">{product.badge}</span>
            )}
            <img
              src={product.image}
              alt={`${product.name} ${product.concentration}`}
              className="alfa-quickbuy__img"
            />
          </div>

          <div className="alfa-quickbuy__info">
            <h2 className="alfa-quickbuy__title">
              {product.name}{' '}
              <span className="alfa-quickbuy__concentration">
                {product.concentration}
              </span>
            </h2>

            <p className="alfa-quickbuy__notes">{product.olfactoryNotes}</p>
            <p className="alfa-quickbuy__description">{product.description}</p>

            {product.intensity && (
              <div className="alfa-quickbuy__intensity">
                <span className="alfa-quickbuy__intensity-label">Intensidade</span>
                <span className="alfa-intensity__squares" aria-hidden="true">
                  {[1, 2, 3, 4].map((step) => {
                    if (product.intensity! >= step) {
                      return <span key={step} className="alfa-intensity__sq is-filled" />;
                    }
                    if (product.intensity! >= step - 0.5) {
                      return <span key={step} className="alfa-intensity__sq is-half" />;
                    }
                    return <span key={step} className="alfa-intensity__sq" />;
                  })}
                </span>
              </div>
            )}

            <div className="alfa-quickbuy__volumes">
              <span className="alfa-quickbuy__volumes-label">Selecione o volume</span>
              <div className="alfa-quickbuy__volumes-grid" role="radiogroup" aria-label="Volume">
                {product.volumes.map((volume) => {
                  const isSelected = volume.sku === activeVolume?.sku;
                  return (
                    <button
                      key={volume.sku}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={!volume.inStock}
                      className={`alfa-volume-btn ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedSku(volume.sku)}
                    >
                      {volume.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="alfa-quickbuy__footer">
          <button
            type="button"
            className="alfa-quickbuy__cta"
            onClick={handleConfirm}
            disabled={!activeVolume}
          >
            <span>Confirmar</span>
            <span>{activeVolume ? formatBRL(activeVolume.price) : ''}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
