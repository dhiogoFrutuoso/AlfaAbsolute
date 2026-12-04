import { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertCircle, GripVertical, Loader2, Plus, Trash2, X } from 'lucide-react';
import { ApiError, apiRequest } from '../../services/api';
import type { AdminProduct } from '../../types/storefront';
import { formatBRL } from '../../utils/format';

interface FeaturedProductsModalProps {
  isOpen: boolean;
  allProducts: AdminProduct[];
  onClose: () => void;
  onSaved: () => void;
}

interface SortableFeaturedRowProps {
  product: AdminProduct;
  index: number;
  onRemove: (id: string) => void;
}

function SortableFeaturedRow({ product, index, onRemove }: SortableFeaturedRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: product._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`alfa-featured-item ${isDragging ? 'is-dragging' : ''}`}
    >
      <button
        type="button"
        className="alfa-featured-item__handle"
        style={{ touchAction: 'none' }}
        aria-label={`Arrastar ${product.title}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} strokeWidth={1.6} />
      </button>

      <span className="alfa-featured-item__pos">#{index + 1}</span>

      <div className="alfa-featured-item__thumb">
        {product.images[0] ? <img src={product.images[0]} alt={product.title} /> : null}
      </div>

      <div className="alfa-featured-item__info">
        <strong>{product.title}</strong>
        <span>{formatBRL(product.price)}</span>
      </div>

      <button
        type="button"
        className="alfa-featured-item__remove"
        onClick={() => onRemove(product._id)}
        aria-label={`Remover ${product.title} dos Produtos Principais`}
      >
        <Trash2 size={15} strokeWidth={1.6} />
      </button>
    </div>
  );
}

export function FeaturedProductsModal({
  isOpen,
  allProducts,
  onClose,
  onSaved,
}: FeaturedProductsModalProps) {
  const [featuredIds, setFeaturedIds] = useState<string[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setShowPicker(false);

    const ordered = allProducts
      .filter((p) => p.isFeatured)
      .sort(
        (a, b) =>
          (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.featuredOrder ?? Number.MAX_SAFE_INTEGER),
      )
      .map((p) => p._id);

    setFeaturedIds(ordered);
  }, [isOpen, allProducts]);

  const productMap = useMemo(
    () => new Map(allProducts.map((p) => [p._id, p])),
    [allProducts],
  );

  const featuredProducts = useMemo(
    () =>
      featuredIds
        .map((id) => productMap.get(id))
        .filter((p): p is AdminProduct => Boolean(p)),
    [featuredIds, productMap],
  );

  if (!isOpen) return null;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setFeaturedIds((prev) => {
      const oldIndex = prev.indexOf(String(active.id));
      const newIndex = prev.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const toggleProductInFeatured = (productId: string) => {
    setFeaturedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiRequest('/api/admin/featured-products', {
        method: 'PUT',
        body: { productIds: featuredIds },
      });
      onSaved();
      onClose();
    } catch (error: unknown) {
      if (error instanceof ApiError || error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível salvar a ordem dos Produtos Principais.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="alfa-modal-overlay" onClick={onClose} role="presentation">
      <div
        className="alfa-admin-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alfa-featured-modal-title"
      >
        <div className="alfa-admin-modal__header">
          <div>
            <p className="alfa-admin-header__eyebrow">CURADORIA DA VITRINE</p>
            <h2 id="alfa-featured-modal-title" className="alfa-admin-modal__title">
              Editar Produtos Principais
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

        <div className="alfa-admin-modal__body">
          {errorMessage && (
            <div className="alfa-auth-alert" role="alert">
              <AlertCircle size={16} strokeWidth={1.6} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="alfa-featured-toolbar">
            <p className="alfa-field__hint">
              Arraste pela alça lateral (mouse ou toque) para definir a ordem exata na Landing Page.
            </p>
            <button
              type="button"
              className="alfa-admin-btn alfa-admin-btn--wood"
              onClick={() => setShowPicker((prev) => !prev)}
            >
              <Plus size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{showPicker ? 'Fechar seleção' : 'Adicionar Item'}</span>
            </button>
          </div>

          {showPicker && (
            <div className="alfa-featured-picker">
              <p className="alfa-featured-picker__title">
                Selecione os produtos para incluir nos Produtos Principais:
              </p>
              {allProducts.length === 0 ? (
                <p className="alfa-admin-empty">Nenhum produto cadastrado ainda.</p>
              ) : (
                <div className="alfa-featured-picker__list">
                  {allProducts.map((product) => {
                    const checked = featuredIds.includes(product._id);
                    return (
                      <label key={product._id} className="alfa-featured-picker__row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProductInFeatured(product._id)}
                        />
                        <div className="alfa-featured-item__thumb">
                          {product.images[0] ? (
                            <img src={product.images[0]} alt={product.title} />
                          ) : null}
                        </div>
                        <div className="alfa-featured-item__info">
                          <strong>{product.title}</strong>
                          <span>{formatBRL(product.price)}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {featuredProducts.length === 0 ? (
            <p className="alfa-admin-empty">
              Nenhum produto principal selecionado. Clique em <strong>Adicionar Item</strong> para escolher.
            </p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={featuredProducts.map((p) => p._id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="alfa-featured-list">
                  {featuredProducts.map((product, index) => (
                    <SortableFeaturedRow
                      key={product._id}
                      product={product}
                      index={index}
                      onRemove={(id) =>
                        setFeaturedIds((prev) => prev.filter((item) => item !== id))
                      }
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        <div className="alfa-admin-modal__footer">
          <button
            type="button"
            className="alfa-admin-btn"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="alfa-admin-btn alfa-admin-btn--primary"
            onClick={() => void handleSave()}
            disabled={isSaving}
          >
            {isSaving ? (
              <>
                <Loader2 size={14} strokeWidth={1.8} className="alfa-spin" />
                <span>Salvando…</span>
              </>
            ) : (
              <span>Salvar Ordem ({featuredProducts.length})</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
