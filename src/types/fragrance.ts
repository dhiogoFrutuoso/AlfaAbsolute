export type SubcategoryId =
  | 'Alfa Absolute'
  | 'Alfa Noir'
  | 'Alfa Cedro'
  | 'Alfa Vetiver';

export type SortOption =
  | 'relevance'
  | 'bestsellers'
  | 'newest'
  | 'discount'
  | 'price-desc'
  | 'price-asc'
  | 'name-asc'
  | 'name-desc';

export type CartDrawerTab = 'account' | 'cart';

export interface ProductVolume {
  label: string;
  price: number;
  originalPrice?: number;
  sku: string;
  inStock: boolean;
}

export interface Product {
  id: string;
  name: string;
  concentration: string;
  subcategory: SubcategoryId;
  olfactoryNotes: string;
  description: string;
  intensity?: 1 | 2 | 3 | 3.5 | 4;
  badge?: 'Best seller' | 'Exclusivo' | 'Novo';
  image: string;
  volumes: ProductVolume[];
  relevanceRank: number;
  bestsellerRank: number;
  releaseOrder: number;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  concentration: string;
  volumeLabel: string;
  unitPrice: number;
  quantity: number;
  image: string;
}

/**
 * Future-ready placeholder for customer authentication (email/password auth
 * and order history will be wired in a future backend/auth phase).
 */
export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  createdAt: string;
}

/**
 * Future-ready placeholder for the ALFA Atelier admin product management form
 * (to be connected to persistence/API in a future phase).
 */
export interface AdminProductPayload {
  name: string;
  concentration: string;
  subcategory: SubcategoryId;
  olfactoryNotes: string;
  description: string;
  intensity?: 1 | 2 | 3 | 3.5 | 4;
  badge?: 'Best seller' | 'Exclusivo' | 'Novo';
  image: string;
  volumes: ProductVolume[];
}
