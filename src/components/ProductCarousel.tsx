import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PublicProduct } from '../types/storefront';
import { StorefrontCard } from './StorefrontCard';
import './ProductCarousel.css';

interface ProductCarouselProps {
  title: string;
  eyebrow?: string;
  products: PublicProduct[];
  highlight?: boolean;
}

export function ProductCarousel({
  title,
  eyebrow,
  products,
  highlight = false,
}: ProductCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  if (products.length === 0) return null;

  const scrollByAmount = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  return (
    <section className={`alfa-carousel-section ${highlight ? 'is-highlight' : ''}`}>
      <div className="alfa-carousel-header">
        <div>
          {eyebrow && <p className="alfa-carousel-eyebrow">{eyebrow}</p>}
          <h2 className="alfa-carousel-title">{title}</h2>
        </div>

        <div className="alfa-carousel-controls">
          <button
            type="button"
            className="alfa-carousel-arrow"
            onClick={() => scrollByAmount('prev')}
            aria-label={`Anterior em ${title}`}
          >
            <ChevronLeft size={18} strokeWidth={1.6} />
          </button>
          <button
            type="button"
            className="alfa-carousel-arrow"
            onClick={() => scrollByAmount('next')}
            aria-label={`Próximo em ${title}`}
          >
            <ChevronRight size={18} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div ref={trackRef} className="alfa-carousel-track" role="region" aria-label={title}>
        {products.map((product) => (
          <div key={product._id} className="alfa-carousel-slide">
            <StorefrontCard product={product} highlight={highlight} />
          </div>
        ))}
      </div>
    </section>
  );
}
