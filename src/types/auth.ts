export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
}

export interface LoginPayload {
  email: string;
  password: string;
  recaptchaToken: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  recaptchaToken: string;
}

export interface AdminSecurityEvent {
  id: string;
  event: string;
  email: string | null;
  ip: string;
  path: string;
  createdAt: string;
}

export interface AdminOverviewResponse {
  status: 'ok';
  timestamp: string;
  admin: AuthUser;
  metrics: {
    totalUsers: number;
    activeAdmins: number;
    activeSessions: number;
    securityEvents24h: number;
  };
  recentSecurityEvents: AdminSecurityEvent[];
}
