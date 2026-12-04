import type { PublicProduct } from '../types/storefront';
import { formatBRL } from './format';

const SITE_ORIGIN = 'https://alfa-absolute.vercel.app';
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export function getWhatsAppNumber(): string | null {
  const raw = (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits : null;
}

export function buildProductWhatsAppUrl(product: Pick<PublicProduct, '_id' | 'title' | 'price'>): string | null {
  const phone = getWhatsAppNumber();
  if (!phone) return null;
  const productUrl = `${SITE_ORIGIN}/produto/${product._id}`;
  const message = `Olá! Tenho interesse no produto *${product.title}* - ${formatBRL(product.price)}. Link: ${productUrl}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export interface CartWhatsAppItem {
  productId: string;
  title: string;
  quantity: number;
  unitPrice: number;
}

export function buildCartWhatsAppUrl(items: CartWhatsAppItem[], total: number): string | null {
  const phone = getWhatsAppNumber();
  if (!phone || items.length === 0) return null;

  const lines = items.map(
    (item, idx) =>
      `${idx + 1}. *${item.title}* — Qtd: ${item.quantity} x ${formatBRL(item.unitPrice)} = ${formatBRL(item.unitPrice * item.quantity)}`,
  );

  const message = [
    'Olá! Gostaria de finalizar meu pedido pela Alfa Absolute:',
    '',
    ...lines,
    '',
    `*Total estimado: ${formatBRL(total)}*`,
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function sendAnalyticsBeacon(path: string, payload: Record<string, unknown>): void {
  const url = `${API_BASE}${path}`;
  const body = JSON.stringify(payload);

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon(url, blob);
      if (sent) return;
    }
  } catch {
    // Fallback to keepalive fetch
  }

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
    credentials: 'include',
  }).catch(() => {
    // Analytics should never interrupt user flow
  });
}

export function trackWhatsAppClick(params: {
  productId?: string;
  productIds?: string[];
  source: 'product' | 'cart';
}): void {
  sendAnalyticsBeacon('/api/analytics/whatsapp-click', params);
}

export function trackPageVisit(path: string): void {
  if (path.startsWith('/escritorio') || path.startsWith('/admin')) {
    return;
  }
  sendAnalyticsBeacon('/api/analytics/visit', { path });
}
