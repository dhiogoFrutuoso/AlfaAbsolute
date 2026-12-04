export type ProductCategoryType = 'offer' | 'combo' | 'combo_offer' | 'custom';
export type ProductStatus = 'active' | 'paused' | 'sold_out';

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

export interface LandingCategorySection {
  key: string;
  name: string;
  type: 'offer' | 'combo' | 'custom';
  products: PublicProduct[];
}

export interface LandingResponse {
  highlights: PublicProduct[];
  featured: PublicProduct[];
  categories: LandingCategorySection[];
  allProducts: PublicProduct[];
}

export interface AdminProduct extends PublicProduct {
  isOfferExpired: boolean;
  whatsappClicks: number;
  updatedAt: string;
}

export interface AdminProductsResponse {
  products: AdminProduct[];
  customCategories: string[];
}

export type DashboardPeriod = 'today' | '7d' | '30d' | 'all';

export interface TopDesiredProduct {
  productId: string;
  title: string;
  price: number;
  status: ProductStatus;
  thumbnail: string | null;
  clicks: number;
  directClicks: number;
  cartClicks: number;
}

export interface AdminDashboardResponse {
  period: DashboardPeriod;
  metrics: {
    totalVisits: number;
    uniqueDailyVisitors: number;
    newRegistrations: number;
    totalLogins: number;
    newUserLogins: number;
    totalWhatsappClicks: number;
    totalProducts: number;
    activeProducts: number;
    pausedProducts: number;
    soldOutProducts: number;
    totalUsers: number;
  };
  topDesiredProducts: TopDesiredProduct[];
}

export interface AdminUserRecord {
  id: string;
  username: string;
  email: string;
  role: 'user' | 'admin';
  isBlocked: boolean;
  blockedAt: string | null;
  termsVersion: string | null;
  termsAcceptedAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminUsersResponse {
  users: AdminUserRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SecurityAlertEvent {
  id: string;
  event: string;
  email: string | null;
  ip: string;
  path: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminSecurityAlertsResponse {
  summary: {
    bruteForce: { last24h: number; last7d: number };
    recaptchaFailed: { last24h: number; last7d: number };
    refreshTokenReuse: { last24h: number; last7d: number };
    adminAccessDenied: { last24h: number; last7d: number };
  };
  events: SecurityAlertEvent[];
}
