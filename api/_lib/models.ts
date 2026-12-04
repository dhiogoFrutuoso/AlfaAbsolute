import type { ObjectId } from 'mongodb';

export type UserRole = 'user' | 'admin';

export const CURRENT_TERMS_VERSION = '1.0';

export interface UserDocument {
  _id: ObjectId;
  username: string;
  usernameLower: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  isBlocked?: boolean;
  blockedAt?: Date | null;
  termsAccepted?: boolean;
  termsVersion?: string;
  termsAcceptedAt?: Date | null;
  lastTermsAcceptedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export type ProductCategoryType = 'offer' | 'combo' | 'combo_offer' | 'custom';
export type ProductStatus = 'active' | 'paused' | 'sold_out';

export interface ProductDocument {
  _id: ObjectId;
  title: string;
  description: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  categoryType: ProductCategoryType;
  customCategoryName: string | null;
  isOffer: boolean;
  isCombo: boolean;
  offerExpiresAt: Date | null;
  status: ProductStatus;
  images: string[];
  isFeatured: boolean;
  featuredOrder: number | null;
  createdBy: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Strict public projection of a product (Data Minimization).
 * Never includes createdBy, internal click counts, or admin flags.
 */
export interface PublicProduct {
  _id: string;
  title: string;
  description: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  categoryType: ProductCategoryType;
  customCategoryName: string | null;
  isOffer: boolean;
  isCombo: boolean;
  offerExpiresAt: string | null;
  status: ProductStatus;
  images: string[];
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
}

export const PUBLIC_PRODUCT_PROJECTION = {
  _id: 1,
  title: 1,
  description: 1,
  price: 1,
  originalPrice: 1,
  discountPercent: 1,
  categoryType: 1,
  customCategoryName: 1,
  isOffer: 1,
  isCombo: 1,
  offerExpiresAt: 1,
  status: 1,
  images: 1,
  isFeatured: 1,
  featuredOrder: 1,
  createdAt: 1,
} as const;

export function isOfferCurrentlyValid(
  product: Pick<ProductDocument, 'isOffer' | 'offerExpiresAt'>,
  now: Date = new Date(),
): boolean {
  if (!product.isOffer) return false;
  if (!product.offerExpiresAt) return true;
  return product.offerExpiresAt.getTime() > now.getTime();
}

export function isProductOfferExpired(
  product: Pick<ProductDocument, 'isOffer' | 'offerExpiresAt'>,
  now: Date = new Date(),
): boolean {
  if (!product.isOffer || !product.offerExpiresAt) return false;
  return product.offerExpiresAt.getTime() <= now.getTime();
}

export function toPublicProduct(
  product: Pick<
    ProductDocument,
    | '_id'
    | 'title'
    | 'description'
    | 'price'
    | 'originalPrice'
    | 'discountPercent'
    | 'categoryType'
    | 'customCategoryName'
    | 'isOffer'
    | 'isCombo'
    | 'offerExpiresAt'
    | 'status'
    | 'images'
    | 'isFeatured'
    | 'featuredOrder'
    | 'createdAt'
  >,
  now: Date = new Date(),
): PublicProduct {
  const offerValid = isOfferCurrentlyValid(product, now);
  return {
    _id: product._id.toHexString(),
    title: product.title,
    description: product.description,
    price: product.price,
    originalPrice: offerValid ? product.originalPrice : null,
    discountPercent: offerValid ? product.discountPercent : null,
    categoryType: product.categoryType,
    customCategoryName: product.customCategoryName,
    isOffer: offerValid,
    isCombo: product.isCombo,
    offerExpiresAt: offerValid && product.offerExpiresAt ? product.offerExpiresAt.toISOString() : null,
    status: product.status,
    images: product.images,
    isFeatured: product.isFeatured,
    featuredOrder: product.featuredOrder,
    createdAt: product.createdAt.toISOString(),
  };
}

export interface SiteVisitDocument {
  _id?: ObjectId;
  path: string;
  visitorHash: string;
  dayKey: string;
  createdAt: Date;
}

export type AuthEventType = 'register' | 'login';

export interface AuthEventDocument {
  _id?: ObjectId;
  type: AuthEventType;
  userId: ObjectId;
  isNewUserLogin: boolean;
  createdAt: Date;
}

export type WhatsAppClickSource = 'product' | 'cart';

export interface WhatsAppClickDocument {
  _id?: ObjectId;
  productId: ObjectId;
  source: WhatsAppClickSource;
  createdAt: Date;
}

export interface RefreshTokenDocument {
  _id: ObjectId;
  userId: ObjectId;
  familyId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByHash: string | null;
  ip: string;
  userAgent: string;
}

export interface RateLimitDocument {
  _id: string;
  count: number;
  expiresAt: Date;
}

export interface LoginLockoutDocument {
  _id: string; // normalized email
  failedAttempts: number;
  lockedUntil: Date | null;
  updatedAt: Date;
  expiresAt: Date;
}

export type SecurityEventType =
  | 'REGISTER_SUCCESS'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGIN_LOCKED'
  | 'LOGOUT'
  | 'RECAPTCHA_FAILED'
  | 'REFRESH_TOKEN_REUSE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'ADMIN_ACCESS'
  | 'ADMIN_ACCESS_DENIED'
  | 'CSRF_REJECTED'
  | 'NOSQL_INJECTION_BLOCKED'
  | 'USER_BLOCKED'
  | 'USER_UNBLOCKED'
  | 'BLOCKED_ACCOUNT_LOGIN'
  | 'INVALID_IMAGE_UPLOAD';

export interface SecurityLogDocument {
  _id?: ObjectId;
  event: SecurityEventType;
  userId: ObjectId | null;
  email: string | null;
  ip: string;
  userAgent: string;
  path: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  expiresAt: Date;
}

export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user._id.toHexString(),
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
