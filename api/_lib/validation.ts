import { z } from 'zod';

export const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
export const WEBP_DATA_URL_PREFIX = 'data:image/webp;base64,';
export const MAX_IMAGE_BYTES = 600 * 1024; // 600 KB per image
export const MAX_IMAGES_PER_PRODUCT = 5;

export const passwordSchema = z
  .string()
  .min(6, 'A senha deve ter no mínimo 6 caracteres.')
  .max(128, 'A senha deve ter no máximo 128 caracteres.');

const acceptedTermsSchema = z.literal(true, {
  message: 'Você deve ler e concordar com os Termos de Uso e a Política de Privacidade.',
});

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'O nome de usuário deve ter entre 3 e 30 caracteres.')
      .max(30, 'O nome de usuário deve ter entre 3 e 30 caracteres.')
      .regex(
        USERNAME_REGEX,
        'Use apenas letras, números, ponto (.), sublinhado (_) ou hífen (-).',
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Informe um endereço de e-mail válido.')
      .max(254, 'O endereço de e-mail é muito longo.'),
    password: passwordSchema,
    acceptedTerms: acceptedTermsSchema,
    recaptchaToken: z.string().min(1, 'Verificação de segurança obrigatória.').max(4096),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Informe um endereço de e-mail válido.')
      .max(254, 'O endereço de e-mail é muito longo.'),
    password: z
      .string()
      .min(1, 'Informe sua senha.')
      .max(128, 'A senha informada é inválida.'),
    acceptedTerms: acceptedTermsSchema,
    recaptchaToken: z.string().min(1, 'Verificação de segurança obrigatória.').max(4096),
  })
  .strict();

export function normalizeCustomCategoryName(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';
  return collapsed
    .split(' ')
    .map((word) => {
      if (!word) return '';
      const lower = word.toLocaleLowerCase('pt-BR');
      return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
    })
    .join(' ');
}

export interface WebpValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Strictly validates that an image string is a real WebP Data URL:
 * 1. Exact prefix `data:image/webp;base64,`
 * 2. Valid Base64 payload under 600 KB
 * 3. Real binary magic bytes: RIFF (bytes 0-3) and WEBP (bytes 8-11)
 */
export function validateWebpDataUrl(dataUrl: string): WebpValidationResult {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(WEBP_DATA_URL_PREFIX)) {
    return {
      valid: false,
      reason: 'Formato inválido. Apenas imagens convertidas para WebP são permitidas.',
    };
  }

  const base64Payload = dataUrl.slice(WEBP_DATA_URL_PREFIX.length);
  if (!base64Payload || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64Payload)) {
    return { valid: false, reason: 'Conteúdo Base64 da imagem inválido.' };
  }

  const approxBytes = Math.floor((base64Payload.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      reason: 'Cada imagem deve ter no máximo 600 KB após conversão para WebP.',
    };
  }

  const buffer = Buffer.from(base64Payload, 'base64');
  if (buffer.length < 12 || buffer.length > MAX_IMAGE_BYTES) {
    return { valid: false, reason: 'Tamanho ou cabeçalho da imagem WebP inválido.' };
  }

  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff !== 'RIFF' || webp !== 'WEBP') {
    return {
      valid: false,
      reason: 'Assinatura binária inválida. O arquivo não é uma imagem WebP autêntica.',
    };
  }

  return { valid: true };
}

export const productCategoryTypeSchema = z.enum(['offer', 'combo', 'combo_offer', 'custom']);
export const productStatusSchema = z.enum(['active', 'paused', 'sold_out']);

export const productInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'O título do produto deve ter pelo menos 2 caracteres.')
      .max(140, 'O título do produto deve ter no máximo 140 caracteres.'),
    description: z
      .string()
      .trim()
      .min(5, 'A descrição do produto deve ter pelo menos 5 caracteres.')
      .max(3000, 'A descrição deve ter no máximo 3000 caracteres.'),
    price: z
      .number({ message: 'Informe um preço válido.' })
      .finite('Informe um preço válido.')
      .positive('O preço deve ser maior que zero.')
      .max(1_000_000, 'Preço acima do limite permitido.'),
    originalPrice: z
      .number({ message: 'Informe um preço antigo válido.' })
      .finite('Informe um preço antigo válido.')
      .positive('O preço antigo deve ser maior que zero.')
      .max(1_000_000, 'Preço antigo acima do limite permitido.')
      .nullable()
      .optional(),
    categoryType: productCategoryTypeSchema,
    customCategoryName: z
      .string()
      .trim()
      .max(60, 'O nome da categoria deve ter no máximo 60 caracteres.')
      .nullable()
      .optional(),
    offerExpiresAt: z.string().datetime({ offset: true }).nullable().optional(),
    status: productStatusSchema.default('active'),
    images: z
      .array(z.string().min(1))
      .min(1, 'Adicione pelo menos 1 imagem do produto.')
      .max(MAX_IMAGES_PER_PRODUCT, `Máximo de ${MAX_IMAGES_PER_PRODUCT} imagens por produto.`),
  })
  .strict()
  .superRefine((data, ctx) => {
    const isOfferCategory = data.categoryType === 'offer' || data.categoryType === 'combo_offer';

    if (data.categoryType === 'custom') {
      const normalized = normalizeCustomCategoryName(data.customCategoryName ?? '');
      if (normalized.length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['customCategoryName'],
          message: 'Informe o nome da categoria personalizada (mínimo 2 caracteres).',
        });
      }
    }

    if (isOfferCategory && data.originalPrice !== null && data.originalPrice !== undefined) {
      if (data.originalPrice <= data.price) {
        ctx.addIssue({
          code: 'custom',
          path: ['originalPrice'],
          message: 'O preço antigo ("De") deve ser maior que o preço atual ("Por").',
        });
      }
    }

    for (let i = 0; i < data.images.length; i += 1) {
      const check = validateWebpDataUrl(data.images[i] ?? '');
      if (!check.valid) {
        ctx.addIssue({
          code: 'custom',
          path: ['images'],
          message: check.reason ?? `Imagem #${i + 1} inválida.`,
        });
        break;
      }
    }
  });

export const updateProductStatusSchema = z
  .object({
    status: productStatusSchema,
  })
  .strict();

export const featuredProductsSchema = z
  .object({
    productIds: z.array(z.string().trim().min(1)).max(50),
  })
  .strict();

export const blockUserSchema = z
  .object({
    isBlocked: z.boolean(),
  })
  .strict();

export const visitEventSchema = z
  .object({
    path: z.string().trim().min(1).max(200),
  })
  .strict();

export const whatsappClickSchema = z
  .object({
    productId: z.string().trim().min(1).optional(),
    productIds: z.array(z.string().trim().min(1)).max(50).optional(),
    source: z.enum(['product', 'cart']).default('product'),
  })
  .strict()
  .refine(
    (data) => Boolean(data.productId) || (Array.isArray(data.productIds) && data.productIds.length > 0),
    {
      message: 'Informe ao menos um produto.',
    },
  );

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProductInput = z.infer<typeof productInputSchema>;
