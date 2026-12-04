import { ObjectId } from 'mongodb';
import { getCollections } from './_lib/db.js';
import {
  PUBLIC_PRODUCT_PROJECTION,
  isOfferCurrentlyValid,
  toPublicProduct,
} from './_lib/models.js';
import { AppError, withApiHandler } from './_lib/security.js';
import { WEBP_DATA_URL_PREFIX } from './_lib/validation.js';

function getRouteSegments(reqUrl: string | undefined, queryRoute: string | string[] | undefined): string[] {
  if (typeof queryRoute === 'string' && queryRoute.trim()) {
    return queryRoute
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const pathname = (reqUrl ?? '').split('?')[0] ?? '';
  const stripped = pathname.replace(/^\/api\/products\/?/, '');
  return stripped
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default withApiHandler(
  {
    methods: ['GET'],
    requireJsonBody: false,
  },
  async (req, res) => {
    const segments = getRouteSegments(req.url, req.query.__route);
    const { products } = await getCollections();
    const now = new Date();

    // GET /api/products
    if (segments.length === 0) {
      const docs = await products
        .find(
          { status: { $in: ['active', 'sold_out'] } },
          { projection: PUBLIC_PRODUCT_PROJECTION },
        )
        .sort({ createdAt: -1 })
        .toArray();

      const visible = docs
        .filter((doc) => !(doc.categoryType === 'offer' && !isOfferCurrentlyValid(doc, now)))
        .map((doc) => toPublicProduct(doc, now));

      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120');
      res.status(200).json({ products: visible });
      return;
    }

    const productId = segments[0] ?? '';
    if (!ObjectId.isValid(productId)) {
      throw new AppError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
    }

    const objectId = new ObjectId(productId);

    // GET /api/products/:id/og-image
    if (segments.length === 2 && segments[1] === 'og-image') {
      const doc = await products.findOne(
        { _id: objectId, status: { $in: ['active', 'sold_out'] } },
        { projection: { images: { $slice: 1 }, status: 1 } },
      );

      const firstImage = doc?.images?.[0];
      if (!doc || !firstImage || !firstImage.startsWith(WEBP_DATA_URL_PREFIX)) {
        throw new AppError(404, 'Imagem do produto não encontrada.', 'IMAGE_NOT_FOUND');
      }

      const base64Data = firstImage.slice(WEBP_DATA_URL_PREFIX.length);
      const imageBuffer = Buffer.from(base64Data, 'base64');

      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('Content-Length', String(imageBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      res.status(200).send(imageBuffer);
      return;
    }

    // GET /api/products/:id
    if (segments.length === 1) {
      const doc = await products.findOne(
        { _id: objectId, status: { $in: ['active', 'sold_out'] } },
        { projection: PUBLIC_PRODUCT_PROJECTION },
      );

      if (!doc) {
        throw new AppError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
      }

      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120');
      res.status(200).json({ product: toPublicProduct(doc, now) });
      return;
    }

    throw new AppError(404, 'Endpoint não encontrado.', 'NOT_FOUND');
  },
);
