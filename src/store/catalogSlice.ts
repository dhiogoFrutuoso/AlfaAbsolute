import { createSelector, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { PRODUCTS } from '../data/products';
import type { Product, SortOption, SubcategoryId } from '../types/fragrance';
import type { RootState } from './index';

const INITIAL_VISIBLE_COUNT = 12;
const LOAD_MORE_STEP = 12;

interface CatalogState {
  products: Product[];
  selectedSubcategory: SubcategoryId | null;
  sortBy: SortOption;
  searchQuery: string;
  visibleCount: number;
  isFilterOpen: boolean;
  isSearchOpen: boolean;
  isNavDrawerOpen: boolean;
}

const initialState: CatalogState = {
  products: PRODUCTS,
  selectedSubcategory: null,
  sortBy: 'relevance',
  searchQuery: '',
  visibleCount: INITIAL_VISIBLE_COUNT,
  isFilterOpen: false,
  isSearchOpen: false,
  isNavDrawerOpen: false,
};

function getMinPrice(product: Product): number {
  if (product.volumes.length === 0) return 0;
  return Math.min(...product.volumes.map((v) => v.price));
}

function getMaxDiscountRatio(product: Product): number {
  let maxRatio = 0;
  for (const volume of product.volumes) {
    if (volume.originalPrice && volume.originalPrice > volume.price) {
      const ratio = (volume.originalPrice - volume.price) / volume.originalPrice;
      if (ratio > maxRatio) maxRatio = ratio;
    }
  }
  return maxRatio;
}

export const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    setSelectedSubcategory: (state, action: PayloadAction<SubcategoryId | null>) => {
      state.selectedSubcategory = action.payload;
      state.visibleCount = INITIAL_VISIBLE_COUNT;
    },
    setSortBy: (state, action: PayloadAction<SortOption>) => {
      state.sortBy = action.payload;
    },
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
      state.visibleCount = INITIAL_VISIBLE_COUNT;
    },
    loadMoreProducts: (state) => {
      state.visibleCount += LOAD_MORE_STEP;
    },
    resetVisibleCount: (state) => {
      state.visibleCount = INITIAL_VISIBLE_COUNT;
    },
    toggleFilter: (state) => {
      state.isFilterOpen = !state.isFilterOpen;
    },
    setFilterOpen: (state, action: PayloadAction<boolean>) => {
      state.isFilterOpen = action.payload;
    },
    toggleSearch: (state) => {
      state.isSearchOpen = !state.isSearchOpen;
    },
    setSearchOpen: (state, action: PayloadAction<boolean>) => {
      state.isSearchOpen = action.payload;
    },
    toggleNavDrawer: (state) => {
      state.isNavDrawerOpen = !state.isNavDrawerOpen;
    },
    setNavDrawerOpen: (state, action: PayloadAction<boolean>) => {
      state.isNavDrawerOpen = action.payload;
    },
    resetCatalogFilters: (state) => {
      state.selectedSubcategory = null;
      state.sortBy = 'relevance';
      state.searchQuery = '';
      state.visibleCount = INITIAL_VISIBLE_COUNT;
    },
  },
});

export const {
  setSelectedSubcategory,
  setSortBy,
  setSearchQuery,
  loadMoreProducts,
  resetVisibleCount,
  toggleFilter,
  setFilterOpen,
  toggleSearch,
  setSearchOpen,
  toggleNavDrawer,
  setNavDrawerOpen,
  resetCatalogFilters,
} = catalogSlice.actions;

export const selectAllProducts = (state: RootState) => state.catalog.products;
export const selectSelectedSubcategory = (state: RootState) =>
  state.catalog.selectedSubcategory;
export const selectSortBy = (state: RootState) => state.catalog.sortBy;
export const selectSearchQuery = (state: RootState) => state.catalog.searchQuery;
export const selectVisibleCount = (state: RootState) => state.catalog.visibleCount;
export const selectIsFilterOpen = (state: RootState) => state.catalog.isFilterOpen;
export const selectIsSearchOpen = (state: RootState) => state.catalog.isSearchOpen;
export const selectIsNavDrawerOpen = (state: RootState) => state.catalog.isNavDrawerOpen;

export const selectFilteredAndSortedProducts = createSelector(
  [selectAllProducts, selectSelectedSubcategory, selectSortBy, selectSearchQuery],
  (products, selectedSubcategory, sortBy, searchQuery) => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = products.filter((product) => {
      if (selectedSubcategory && product.subcategory !== selectedSubcategory) {
        return false;
      }
      if (!normalizedQuery) return true;

      const haystack = [
        product.name,
        product.concentration,
        product.subcategory,
        product.olfactoryNotes,
        product.description,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });

    const sorted = [...filtered];

    switch (sortBy) {
      case 'bestsellers':
        sorted.sort((a, b) => a.bestsellerRank - b.bestsellerRank);
        break;
      case 'newest':
        sorted.sort((a, b) => b.releaseOrder - a.releaseOrder);
        break;
      case 'discount':
        sorted.sort((a, b) => {
          const diff = getMaxDiscountRatio(b) - getMaxDiscountRatio(a);
          return diff !== 0 ? diff : a.relevanceRank - b.relevanceRank;
        });
        break;
      case 'price-desc':
        sorted.sort((a, b) => getMinPrice(b) - getMinPrice(a));
        break;
      case 'price-asc':
        sorted.sort((a, b) => getMinPrice(a) - getMinPrice(b));
        break;
      case 'name-asc':
        sorted.sort((a, b) =>
          `${a.name} ${a.concentration}`.localeCompare(`${b.name} ${b.concentration}`, 'pt-BR'),
        );
        break;
      case 'name-desc':
        sorted.sort((a, b) =>
          `${b.name} ${b.concentration}`.localeCompare(`${a.name} ${a.concentration}`, 'pt-BR'),
        );
        break;
      case 'relevance':
      default:
        sorted.sort((a, b) => a.relevanceRank - b.relevanceRank);
        break;
    }

    return sorted;
  },
);

export const selectTotalMatchingCount = createSelector(
  [selectFilteredAndSortedProducts],
  (filtered) => filtered.length,
);

export const selectVisibleProducts = createSelector(
  [selectFilteredAndSortedProducts, selectVisibleCount],
  (filtered, visibleCount) => filtered.slice(0, visibleCount),
);

export const selectHasMoreProducts = createSelector(
  [selectTotalMatchingCount, selectVisibleCount],
  (total, visibleCount) => visibleCount < total,
);

export default catalogSlice.reducer;
