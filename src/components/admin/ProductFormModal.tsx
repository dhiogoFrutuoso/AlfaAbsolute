import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { z } from 'zod';
import { ApiError, apiRequest } from '../../services/api';
import type {
  AdminProduct,
  ProductCategoryType,
  ProductStatus,
} from '../../types/storefront';
import {
  convertImageFileToWebpDataUrl,
  estimateDataUrlKb,
} from '../../utils/imageToWebp';

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: AdminProduct | null;
  existingCustomCategories: string[];
  onClose: () => void;
  onSaved: () => void;
}

const MAX_IMAGES = 5;

function formatCurrencyInputFromNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value) || value <= 0) return '';
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function maskBrlInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const cents = Number.parseInt(digits, 10);
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function parseBrlInput(masked: string): number | null {
  const digits = masked.replace(/\D/g, '');
  if (!digits) return null;
  const value = Number.parseInt(digits, 10) / 100;
  return Number.isFinite(value) && value > 0 ? value : null;
}

function toDatetimeLocalValue(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const frontendProductSchema = z
  .object({
    title: z.string().trim().min(2, 'Informe o título do produto (mín. 2 caracteres).').max(140),
    description: z.string().trim().min(5, 'Informe uma descrição (mín. 5 caracteres).').max(3000),
    price: z.number({ message: 'Informe o preço atual.' }).positive('O preço deve ser maior que zero.'),
    originalPrice: z.number().positive().nullable(),
    categoryType: z.enum(['offer', 'combo', 'combo_offer', 'custom']),
    customCategoryName: z.string().trim().nullable(),
    offerExpiresAt: z.string().nullable(),
    status: z.enum(['active', 'paused', 'sold_out']),
    images: z.array(z.string().startsWith('data:image/webp;base64,')).min(1, 'Adicione pelo menos 1 imagem.').max(MAX_IMAGES),
  })
  .superRefine((data, ctx) => {
    const isOffer = data.categoryType === 'offer' || data.categoryType === 'combo_offer';
    if (data.categoryType === 'custom' && (!data.customCategoryName || data.customCategoryName.trim().length < 2)) {
      ctx.addIssue({
        code: 'custom',
        path: ['customCategoryName'],
        message: 'Informe o nome da nova categoria personalizada.',
      });
    }
    if (isOffer && data.originalPrice !== null && data.originalPrice <= data.price) {
      ctx.addIssue({
        code: 'custom',
        path: ['originalPrice'],
        message: 'O preço antigo ("De") deve ser maior que o preço atual ("Por").',
      });
    }
  });

export function ProductFormModal({
  isOpen,
  editingProduct,
  existingCustomCategories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [originalPriceInput, setOriginalPriceInput] = useState('');
  const [status, setStatus] = useState<ProductStatus>('active');
  const [categorySelect, setCategorySelect] = useState<string>('offer');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [offerExpiresLocal, setOfferExpiresLocal] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const [isConverting, setIsConverting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);

    if (editingProduct) {
      setTitle(editingProduct.title);
      setDescription(editingProduct.description);
      setPriceInput(formatCurrencyInputFromNumber(editingProduct.price));
      setOriginalPriceInput(formatCurrencyInputFromNumber(editingProduct.originalPrice));
      setStatus(editingProduct.status);
      if (editingProduct.categoryType === 'custom' && editingProduct.customCategoryName) {
        setCategorySelect(`existing:${editingProduct.customCategoryName}`);
        setNewCategoryName('');
      } else {
        setCategorySelect(editingProduct.categoryType);
        setNewCategoryName('');
      }
      setOfferExpiresLocal(toDatetimeLocalValue(editingProduct.offerExpiresAt));
      setImages(editingProduct.images);
    } else {
      setTitle('');
      setDescription('');
      setPriceInput('');
      setOriginalPriceInput('');
      setStatus('active');
      setCategorySelect('offer');
      setNewCategoryName('');
      setOfferExpiresLocal('');
      setImages([]);
    }
  }, [isOpen, editingProduct]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isSubmitting, onClose]);

  const resolvedCategory = useMemo((): {
    categoryType: ProductCategoryType;
    customCategoryName: string | null;
  } => {
    if (categorySelect === 'offer' || categorySelect === 'combo' || categorySelect === 'combo_offer') {
      return { categoryType: categorySelect, customCategoryName: null };
    }
    if (categorySelect.startsWith('existing:')) {
      return {
        categoryType: 'custom',
        customCategoryName: categorySelect.slice('existing:'.length),
      };
    }
    return {
      categoryType: 'custom',
      customCategoryName: newCategoryName.trim() || null,
    };
  }, [categorySelect, newCategoryName]);

  const isOfferCategory =
    resolvedCategory.categoryType === 'offer' ||
    resolvedCategory.categoryType === 'combo_offer';

  const previewDiscount = useMemo(() => {
    const p = parseBrlInput(priceInput);
    const orig = parseBrlInput(originalPriceInput);
    if (!isOfferCategory || !p || !orig || orig <= p) return null;
    return Math.round(((orig - p) / orig) * 100);
  }, [isOfferCategory, priceInput, originalPriceInput]);

  if (!isOpen) return null;

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setErrorMessage(`Máximo de ${MAX_IMAGES} imagens por produto.`);
      event.target.value = '';
      return;
    }

    setErrorMessage(null);
    setIsConverting(true);
    try {
      const files = Array.from(fileList).slice(0, remainingSlots);
      const converted: string[] = [];
      for (const file of files) {
        const webp = await convertImageFileToWebpDataUrl(file);
        converted.push(webp);
      }
      setImages((prev) => [...prev, ...converted]);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Erro ao converter imagem para WebP.',
      );
    } finally {
      setIsConverting(false);
      event.target.value = '';
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting || isConverting) return;

    setErrorMessage(null);
    const parsedPrice = parseBrlInput(priceInput);
    const parsedOriginalPrice = isOfferCategory ? parseBrlInput(originalPriceInput) : null;
    const offerExpiresIso =
      isOfferCategory && offerExpiresLocal
        ? new Date(offerExpiresLocal).toISOString()
        : null;

    const payload = {
      title: title.trim(),
      description: description.trim(),
      price: parsedPrice ?? 0,
      originalPrice: parsedOriginalPrice,
      categoryType: resolvedCategory.categoryType,
      customCategoryName: resolvedCategory.customCategoryName,
      offerExpiresAt: offerExpiresIso,
      status,
      images,
    };

    const validation = frontendProductSchema.safeParse(payload);
    if (!validation.success) {
      setErrorMessage(validation.error.issues[0]?.message ?? 'Verifique os campos do formulário.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingProduct) {
        await apiRequest(`/api/admin/products/${editingProduct._id}`, {
          method: 'PUT',
          body: validation.data,
        });
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: validation.data,
        });
      }
      onSaved();
      onClose();
    } catch (error: unknown) {
      if (error instanceof ApiError || error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível salvar o produto.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const mergedCustomCategories = Array.from(
    new Set([
      ...existingCustomCategories,
      ...(editingProduct?.categoryType === 'custom' && editingProduct.customCategoryName
        ? [editingProduct.customCategoryName]
        : []),
    ]),
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <div className="alfa-modal-overlay" onClick={onClose} role="presentation">
      <div
        className="alfa-admin-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alfa-product-modal-title"
      >
        <div className="alfa-admin-modal__header">
          <div>
            <p className="alfa-admin-header__eyebrow">GESTÃO DE PRODUTOS</p>
            <h2 id="alfa-product-modal-title" className="alfa-admin-modal__title">
              {editingProduct ? 'Editar Produto' : 'Postar Produto Novo'}
            </h2>
          </div>
          <button
            type="button"
            className="alfa-admin-modal__close"
            onClick={onClose}
            aria-label="Fechar modal"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <form className="alfa-admin-modal__form" onSubmit={handleSubmit} noValidate>
          <div className="alfa-admin-modal__body">
            {errorMessage && (
              <div className="alfa-auth-alert" role="alert">
                <AlertCircle size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="alfa-form-grid">
              <div className="alfa-field alfa-field--full">
                <label htmlFor="prod-title" className="alfa-field__label">
                  Título do Produto *
                </label>
                <input
                  id="prod-title"
                  type="text"
                  className="alfa-field__input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Alfa Noir Elixir 100ml"
                  maxLength={140}
                  required
                />
              </div>

              <div className="alfa-field alfa-field--full">
                <label htmlFor="prod-desc" className="alfa-field__label">
                  Descrição *
                </label>
                <textarea
                  id="prod-desc"
                  className="alfa-field__textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva os detalhes, diferenciais e notas do produto..."
                  rows={4}
                  maxLength={3000}
                  required
                />
              </div>

              <div className="alfa-field">
                <label htmlFor="prod-price" className="alfa-field__label">
                  Preço Atual ("Por") R$ *
                </label>
                <input
                  id="prod-price"
                  type="text"
                  inputMode="numeric"
                  className="alfa-field__input"
                  value={priceInput}
                  onChange={(e) => setPriceInput(maskBrlInput(e.target.value))}
                  placeholder="0,00"
                  required
                />
              </div>

              <div className="alfa-field">
                <label htmlFor="prod-status" className="alfa-field__label">
                  Status do Produto
                </label>
                <select
                  id="prod-status"
                  className="alfa-field__input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                >
                  <option value="active">Ativo (Visível na vitrine)</option>
                  <option value="paused">Pausado (Oculto na vitrine)</option>
                  <option value="sold_out">Esgotado (Visível com selo)</option>
                </select>
              </div>

              <div className="alfa-field alfa-field--full">
                <label htmlFor="prod-category" className="alfa-field__label">
                  Categoria *
                </label>
                <select
                  id="prod-category"
                  className="alfa-field__input"
                  value={categorySelect}
                  onChange={(e) => setCategorySelect(e.target.value)}
                >
                  <option value="offer">Oferta</option>
                  <option value="combo">Combo</option>
                  <option value="combo_offer">Combo + Oferta</option>
                  {mergedCustomCategories.map((cat) => (
                    <option key={cat} value={`existing:${cat}`}>
                      {cat}
                    </option>
                  ))}
                  <option value="other">Outro (Criar nova categoria)</option>
                </select>
              </div>

              {categorySelect === 'other' && (
                <div className="alfa-field alfa-field--full">
                  <label htmlFor="prod-new-cat" className="alfa-field__label">
                    Nome da Nova Categoria *
                  </label>
                  <input
                    id="prod-new-cat"
                    type="text"
                    className="alfa-field__input"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Ex.: Perfumes Importados, Kits Presente..."
                    maxLength={60}
                    required
                  />
                </div>
              )}

              {isOfferCategory && (
                <>
                  <div className="alfa-field">
                    <label htmlFor="prod-original-price" className="alfa-field__label">
                      Preço Antigo ("De") R$ — Opcional
                    </label>
                    <input
                      id="prod-original-price"
                      type="text"
                      inputMode="numeric"
                      className="alfa-field__input"
                      value={originalPriceInput}
                      onChange={(e) => setOriginalPriceInput(maskBrlInput(e.target.value))}
                      placeholder="0,00"
                    />
                    {previewDiscount !== null && (
                      <span className="alfa-field__hint" style={{ color: 'var(--alfa-wood-dark)', fontWeight: 600 }}>
                        Desconto calculado automaticamente: -{previewDiscount}% OFF
                      </span>
                    )}
                  </div>

                  <div className="alfa-field">
                    <label htmlFor="prod-expires" className="alfa-field__label">
                      Expiração da Oferta — Opcional
                    </label>
                    <input
                      id="prod-expires"
                      type="datetime-local"
                      className="alfa-field__input"
                      value={offerExpiresLocal}
                      onChange={(e) => setOfferExpiresLocal(e.target.value)}
                    />
                    <span className="alfa-field__hint">
                      Após esta data/hora, a oferta expira automaticamente na vitrine.
                    </span>
                  </div>
                </>
              )}

              <div className="alfa-field alfa-field--full">
                <label className="alfa-field__label">
                  Imagens do Produto (1 a {MAX_IMAGES} — conversão automática para WebP) *
                </label>

                <div className="alfa-upload-row">
                  <label className="alfa-upload-trigger">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={isConverting || images.length >= MAX_IMAGES}
                      onChange={(e) => void handleFilesSelected(e)}
                    />
                    {isConverting ? (
                      <>
                        <Loader2 size={15} strokeWidth={1.7} className="alfa-spin" />
                        <span>Convertendo para WebP…</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus size={15} strokeWidth={1.6} />
                        <span>
                          Selecionar imagens ({images.length}/{MAX_IMAGES})
                        </span>
                      </>
                    )}
                  </label>
                  <span className="alfa-field__hint">
                    JPG, PNG ou WebP • Redimensionado automaticamente (máx. 1200px) em WebP.
                  </span>
                </div>

                {images.length > 0 && (
                  <div className="alfa-upload-previews">
                    {images.map((src, index) => (
                      <div key={index} className="alfa-upload-preview">
                        <img src={src} alt={`Prévia ${index + 1}`} />
                        <span className="alfa-upload-preview__size">
                          {index === 0 ? 'Capa • ' : ''}
                          {estimateDataUrlKb(src)} KB
                        </span>
                        <button
                          type="button"
                          className="alfa-upload-preview__remove"
                          onClick={() =>
                            setImages((prev) => prev.filter((_, idx) => idx !== index))
                          }
                          aria-label={`Remover imagem ${index + 1}`}
                        >
                          <Trash2 size={13} strokeWidth={1.6} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="alfa-admin-modal__footer">
            <button
              type="button"
              className="alfa-admin-btn"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="alfa-admin-btn alfa-admin-btn--primary"
              disabled={isSubmitting || isConverting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} strokeWidth={1.8} className="alfa-spin" />
                  <span>Salvando…</span>
                </>
              ) : (
                <span>{editingProduct ? 'Salvar Alterações' : 'Publicar Produto'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
