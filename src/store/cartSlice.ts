import { createSelector, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { CartDrawerTab, CartItem } from '../types/fragrance';
import type { RootState } from './index';

const CART_STORAGE_KEY = 'alfa_absolute_cart_v1';

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  activeTab: CartDrawerTab;
  quickBuyProductId: string | null;
}

function loadCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartItem).productId === 'string' &&
        typeof (item as CartItem).sku === 'string' &&
        typeof (item as CartItem).quantity === 'number' &&
        (item as CartItem).quantity > 0,
    );
  } catch {
    return [];
  }
}

function saveCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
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
        existing.quantity += qtyToAdd;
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
          target.quantity = quantity;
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
