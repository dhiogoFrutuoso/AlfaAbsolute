import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  loadMoreProducts,
  resetCatalogFilters,
  selectHasMoreProducts,
  selectVisibleProducts,
} from '../store/catalogSlice';
import { ProductCard } from './ProductCard';
import './ProductGrid.css';

export function ProductGrid() {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectVisibleProducts);
  const hasMoreProducts = useAppSelector(selectHasMoreProducts);

  if (products.length === 0) {
    return (
      <section className="alfa-grid-empty" aria-live="polite">
        <p className="alfa-grid-empty__title">Nenhuma criação encontrada</p>
        <p className="alfa-grid-empty__copy">
          Ajuste sua busca ou explore toda a coleção de fragrâncias masculinas ALFA.
        </p>
        <button
          type="button"
          className="alfa-show-more-btn"
          onClick={() => dispatch(resetCatalogFilters())}
        >
          Limpar filtros
        </button>
      </section>
    );
  }

  return (
    <section className="alfa-grid-section" aria-label="Catálogo de Fragrâncias Masculinas">
      <div className="alfa-product-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {hasMoreProducts && (
        <div className="alfa-grid-footer">
          <button
            type="button"
            className="alfa-show-more-btn"
            onClick={() => dispatch(loadMoreProducts())}
          >
            Mostrar mais
          </button>
        </div>
      )}
    </section>
  );
}
