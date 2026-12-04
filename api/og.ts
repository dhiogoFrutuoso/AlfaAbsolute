import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ObjectId } from 'mongodb';
import { getCollections } from './_lib/db.js';
import { isOfferCurrentlyValid } from './_lib/models.js';

const SITE_ORIGIN = 'https://alfa-absolute.vercel.app';
const DEFAULT_TITLE = 'ALFA ABSOLUTE — Alta Perfumaria & Catálogo Exclusivo';
const DEFAULT_DESCRIPTION =
  'Descubra ofertas, combos e produtos exclusivos da Alfa Absolute. Peça diretamente pelo WhatsApp.';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Serverless Open Graph renderer for social media crawlers (WhatsApp, Instagram,
 * Facebook, Twitter/X, Telegram) on `/produto/:id` and `/`.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const productId = typeof req.query.productId === 'string' ? req.query.productId.trim() : '';

  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESCRIPTION;
  let imageUrl = `${SITE_ORIGIN}/images/alfa-absolute-edp.jpg`;
  let canonicalUrl = `${SITE_ORIGIN}/`;
  let ogType = 'website';

  if (productId && ObjectId.isValid(productId)) {
    canonicalUrl = `${SITE_ORIGIN}/produto/${productId}`;
    try {
      const { products } = await getCollections();
      const doc = await products.findOne(
        { _id: new ObjectId(productId), status: { $in: ['active', 'sold_out'] } },
        {
          projection: {
            _id: 1,
            title: 1,
            description: 1,
            price: 1,
            originalPrice: 1,
            discountPercent: 1,
            isOffer: 1,
            offerExpiresAt: 1,
            images: { $slice: 1 },
          },
        },
      );

      if (doc) {
        const offerValid = isOfferCurrentlyValid(doc);
        const priceFormatted = formatBRL(doc.price);
        const discountSuffix =
          offerValid && doc.discountPercent ? ` (-${doc.discountPercent}% OFF)` : '';
        title = `${doc.title} — ${priceFormatted}${discountSuffix} | Alfa Absolute`;
        const cleanDesc = doc.description.replace(/\s+/g, ' ').trim();
        description =
          cleanDesc.length > 160 ? `${cleanDesc.slice(0, 157)}...` : cleanDesc;
        if (doc.images && doc.images.length > 0) {
          imageUrl = `${SITE_ORIGIN}/api/products/${doc._id.toHexString()}/og-image`;
        }
        ogType = 'product';
      }
    } catch {
      // Fallback safely to default metadata if DB is momentarily unreachable
    }
  }

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeImage = escapeHtml(imageUrl);
  const safeUrl = escapeHtml(canonicalUrl);

  const html = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta property="og:site_name" content="Alfa Absolute" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImage}" />
    <meta property="og:image:type" content="image/webp" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:locale" content="pt_BR" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImage}" />
    <link rel="canonical" href="${safeUrl}" />
  </head>
  <body>
    <main>
      <h1>${safeTitle}</h1>
      <p>${safeDesc}</p>
      <a href="${safeUrl}">Ver na Alfa Absolute</a>
    </main>
  </body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
  res.status(200).send(html);
}
