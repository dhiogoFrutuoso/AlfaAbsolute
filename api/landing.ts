import { getCollections } from './_lib/db.js';
import {
  PUBLIC_PRODUCT_PROJECTION,
  isOfferCurrentlyValid,
  toPublicProduct,
  type PublicProduct,
} from './_lib/models.js';
import { withApiHandler } from './_lib/security.js';

export interface LandingCategorySection {
  key: string;
  name: string;
  type: 'offer' | 'combo' | 'custom';
  products: PublicProduct[];
}

export default withApiHandler(
  {
    methods: ['GET'],
    requireJsonBody: false,
  },
  async (_req, res) => {
    const { products } = await getCollections();
    const now = new Date();

    const docs = await products
      .find(
        { status: { $in: ['active', 'sold_out'] } },
        { projection: PUBLIC_PRODUCT_PROJECTION },
      )
      .sort({ createdAt: -1 })
      .toArray();

    const publicProducts: PublicProduct[] = [];
    const highlights: PublicProduct[] = [];
    const featured: PublicProduct[] = [];
    const offersList: PublicProduct[] = [];
    const combosList: PublicProduct[] = [];
    const customMap = new Map<string, PublicProduct[]>();

    for (const doc of docs) {
      const offerValid = isOfferCurrentlyValid(doc, now);

      // If a pure 'offer' product has expired, hide it from public offers and landing
      if (doc.categoryType === 'offer' && !offerValid) {
        continue;
      }

      const item = toPublicProduct(doc, now);
      publicProducts.push(item);

      // Highlights block at top: active products with valid offer or combo
      if (doc.status === 'active' && (offerValid || doc.isCombo)) {
        highlights.push(item);
      }

      if (doc.isFeatured) {
        featured.push(item);
      }

      if (offerValid) {
        offersList.push(item);
      }

      if (doc.isCombo) {
        combosList.push(item);
      }

      if (doc.categoryType === 'custom' && doc.customCategoryName) {
        const key = doc.customCategoryName;
        const bucket = customMap.get(key);
        if (bucket) {
          bucket.push(item);
        } else {
          customMap.set(key, [item]);
        }
      }
    }

    featured.sort((a, b) => {
      const orderA = a.featuredOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.featuredOrder ?? Number.MAX_SAFE_INTEGER;
      return orderA - orderB;
    });

    const categories: LandingCategorySection[] = [];

    if (offersList.length > 0) {
      categories.push({
        key: 'ofertas',
        name: 'Ofertas',
        type: 'offer',
        products: offersList,
      });
    }

    if (combosList.length > 0) {
      categories.push({
        key: 'combos',
        name: 'Combos',
        type: 'combo',
        products: combosList,
      });
    }

    const sortedCustomNames = Array.from(customMap.keys()).sort((a, b) =>
      a.localeCompare(b, 'pt-BR'),
    );
    for (const name of sortedCustomNames) {
      const items = customMap.get(name);
      if (items && items.length > 0) {
        categories.push({
          key: `custom:${name.toLowerCase()}`,
          name,
          type: 'custom',
          products: items,
        });
      }
    }

    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120');
    res.status(200).json({
      highlights,
      featured,
      categories,
      allProducts: publicProducts,
    });
  },
);
