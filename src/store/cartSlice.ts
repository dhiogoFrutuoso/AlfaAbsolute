import { createSelector, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { CartDrawerTab, CartItem } from '../types/fragrance';
import type { PublicProduct } from '../types/storefront';
import type { RootState } from './index';

const CART_STORAGE_KEY = 'alfa_absolute_cart_v2';

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  activeTab: CartDrawerTab;
  quickBuyProductId: string | null;
}

interface StoredCartEntry {
  productId: string;
  sku: string;
  quantity: number;
  name?: string;
  concentration?: string;
  volumeLabel?: string;
  unitPrice?: number;
  image?: string;
}

function loadCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StoredCartEntry =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as StoredCartEntry).productId === 'string' &&
          typeof (item as StoredCartEntry).quantity === 'number' &&
          (item as StoredCartEntry).quantity > 0,
      )
      .map((entry) => ({
        productId: entry.productId,
        sku: entry.sku || entry.productId,
        name: entry.name || 'Produto ALFA',
        concentration: entry.concentration || '',
        volumeLabel: entry.volumeLabel || 'Unidade',
        unitPrice: typeof entry.unitPrice === 'number' ? entry.unitPrice : 0,
        quantity: Math.min(99, Math.max(1, Math.floor(entry.quantity))),
        image: entry.image || '',
      }));
  } catch {
    return [];
  }
}

function saveCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Store minimal identifiers + display metadata (prices are re-validated from API on load)
    const compact: StoredCartEntry[] = items.map((item) => ({
      productId: item.productId,
      sku: item.sku,
      quantity: item.quantity,
      name: item.name,
      unitPrice: item.unitPrice,
      volumeLabel: item.volumeLabel,
    }));
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }
}

const initialState: CartState = {
  items: loadCartFromStorage(),
  isDrawerOpen: false,
  activeTab: 'cart',
  quickBuyProductId: null,
};

interface AddToCartPayload {
  item: Omit<CartItem, 'quantity'> & { quantity?: number };
  openCartDrawer?: boolean;
}

interface CartItemIdentity {
  productId: string;
  sku: string;
}

interface UpdateQuantityPayload extends CartItemIdentity {
  quantity: number;
}

export const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addToCart: (state, action: PayloadAction<AddToCartPayload>) => {
      const { item, openCartDrawer = true } = action.payload;
      const qtyToAdd = Math.max(1, item.quantity ?? 1);
      const existing = state.items.find(
        (entry) => entry.productId === item.productId && entry.sku === item.sku,
      );

      if (existing) {
        existing.quantity = Math.min(99, existing.quantity + qtyToAdd);
        existing.unitPrice = item.unitPrice;
        existing.name = item.name;
        existing.image = item.image;
      } else {
        state.items.push({
          ...item,
          quantity: qtyToAdd,
        });
      }

      saveCartToStorage(state.items);

      if (openCartDrawer) {
        state.activeTab = 'cart';
        state.isDrawerOpen = true;
      }
    },
    syncCartWithLiveProducts: (state, action: PayloadAction<PublicProduct[]>) => {
      const liveMap = new Map(action.payload.map((p) => [p._id, p]));
      const nextItems: CartItem[] = [];

      for (const item of state.items) {
        const live = liveMap.get(item.productId);
        // Only keep items that still exist and are active
        if (!live || live.status !== 'active') {
          continue;
        }
        nextItems.push({
          ...item,
          name: live.title,
          unitPrice: live.price,
          image: live.images[0] ?? item.image,
          concentration: live.isCombo ? 'Combo' : live.isOffer ? 'Oferta' : '',
          volumeLabel: live.customCategoryName || (live.isCombo ? 'Combo' : live.isOffer ? 'Oferta' : 'Alfa Absolute'),
        });
      }

      state.items = nextItems;
      saveCartToStorage(state.items);
    },
    removeFromCart: (state, action: PayloadAction<CartItemIdentity>) => {
      const { productId, sku } = action.payload;
      state.items = state.items.filter(
        (entry) => !(entry.productId === productId && entry.sku === sku),
      );
      saveCartToStorage(state.items);
    },
    updateQuantity: (state, action: PayloadAction<UpdateQuantityPayload>) => {
      const { productId, sku, quantity } = action.payload;
      if (quantity <= 0) {
        state.items = state.items.filter(
          (entry) => !(entry.productId === productId && entry.sku === sku),
        );
      } else {
        const target = state.items.find(
          (entry) => entry.productId === productId && entry.sku === sku,
        );
        if (target) {
          target.quantity = Math.min(99, quantity);
        }
      }
      saveCartToStorage(state.items);
    },
    clearCart: (state) => {
      state.items = [];
      saveCartToStorage(state.items);
    },
    openDrawer: (state, action: PayloadAction<CartDrawerTab | undefined>) => {
      if (action.payload) {
        state.activeTab = action.payload;
      }
      state.isDrawerOpen = true;
    },
    closeDrawer: (state) => {
      state.isDrawerOpen = false;
    },
    setActiveTab: (state, action: PayloadAction<CartDrawerTab>) => {
      state.activeTab = action.payload;
    },
    openQuickBuy: (state, action: PayloadAction<string>) => {
      state.quickBuyProductId = action.payload;
    },
    closeQuickBuy: (state) => {
      state.quickBuyProductId = null;
    },
  },
});

export const {
  addToCart,
  syncCartWithLiveProducts,
  removeFromCart,
  updateQuantity,
  clearCart,
  openDrawer,
  closeDrawer,
  setActiveTab,
  openQuickBuy,
  closeQuickBuy,
} = cartSlice.actions;

export const selectCartItems = (state: RootState) => state.cart.items;
export const selectIsCartDrawerOpen = (state: RootState) => state.cart.isDrawerOpen;
export const selectCartActiveTab = (state: RootState) => state.cart.activeTab;
export const selectQuickBuyProductId = (state: RootState) => state.cart.quickBuyProductId;

export const selectCartCount = createSelector([selectCartItems], (items) =>
  items.reduce((sum, item) => sum + item.quantity, 0),
);

export const selectCartSubtotal = createSelector([selectCartItems], (items) =>
  items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
);

export default cartSlice.reducer;
