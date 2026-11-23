import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SORT_OPTIONS, SUBCATEGORIES } from '../data/products';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  selectIsFilterOpen,
  selectSelectedSubcategory,
  selectSortBy,
  selectTotalMatchingCount,
  setSelectedSubcategory,
  setSortBy,
  toggleFilter,
} from '../store/catalogSlice';
import './FilterSortBar.css';

export function FilterSortBar() {
  const dispatch = useAppDispatch();
  const sortBy = useAppSelector(selectSortBy);
  const selectedSubcategory = useAppSelector(selectSelectedSubcategory);
  const isFilterOpen = useAppSelector(selectIsFilterOpen);
  const totalCount = useAppSelector(selectTotalMatchingCount);

  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  const activeSortLabel =
    SORT_OPTIONS.find((option) => option.value === sortBy)?.label ?? 'Relevância';

  useEffect(() => {
    if (!isSortOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setIsSortOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSortOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isSortOpen]);

  return (
    <section className="alfa-filter-bar" aria-label="Ordenação e filtros de catálogo">
      <div className="alfa-filter-bar__row">
        <div className="alfa-filter-bar__controls">
          <div className="alfa-sort-dropdown" ref={sortDropdownRef}>
            <button
              type="button"
              className="alfa-sort-trigger"
              onClick={() => setIsSortOpen((prev) => !prev)}
              aria-expanded={isSortOpen}
              aria-haspopup="listbox"
            >
              <span className="alfa-sort-trigger__prefix">Ordenar Por</span>
              <span className="alfa-sort-trigger__value">{activeSortLabel}</span>
              <ChevronDown
                size={14}
                strokeWidth={1.6}
                className={`alfa-chevron ${isSortOpen ? 'is-rotated' : ''}`}
              />
            </button>

            {isSortOpen && (
              <ul
                className="alfa-sort-menu"
                role="listbox"
                aria-label="Opções de ordenação"
              >
                {SORT_OPTIONS.map((option) => (
                  <li key={option.value} role="option" aria-selected={sortBy === option.value}>
                    <button
                      type="button"
                      className={`alfa-sort-option ${
                        sortBy === option.value ? 'is-selected' : ''
                      }`}
                      onClick={() => {
                        dispatch(setSortBy(option.value));
                        setIsSortOpen(false);
                      }}
                    >
                      {option.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <span className="alfa-filter-divider" aria-hidden="true" />

          <button
            type="button"
            className={`alfa-subcat-trigger ${isFilterOpen ? 'is-open' : ''}`}
            onClick={() => dispatch(toggleFilter())}
            aria-expanded={isFilterOpen}
          >
            <span>
              Subcategoria
              {selectedSubcategory ? `: ${selectedSubcategory}` : ''}
            </span>
            <ChevronDown
              size={14}
              strokeWidth={1.6}
              className={`alfa-chevron ${isFilterOpen ? 'is-rotated' : ''}`}
            />
          </button>
        </div>

        <div className="alfa-filter-bar__right">
          <button
            type="button"
            className="alfa-mobile-filter-btn"
            onClick={() => dispatch(toggleFilter())}
            aria-expanded={isFilterOpen}
          >
            Filtrar
          </button>
          <span className="alfa-product-count">
            {totalCount} {totalCount === 1 ? 'Produto' : 'Produtos'}
          </span>
        </div>
      </div>

      {isFilterOpen && (
        <div className="alfa-chips-row" role="group" aria-label="Filtrar por subcategoria">
          <button
            type="button"
            className={`alfa-chip ${selectedSubcategory === null ? 'is-active' : ''}`}
            onClick={() => dispatch(setSelectedSubcategory(null))}
          >
            Todas
          </button>

          {SUBCATEGORIES.map((subcategory) => (
            <button
              key={subcategory}
              type="button"
              className={`alfa-chip ${
                selectedSubcategory === subcategory ? 'is-active' : ''
              }`}
              onClick={() => dispatch(setSelectedSubcategory(subcategory))}
            >
              {subcategory}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
