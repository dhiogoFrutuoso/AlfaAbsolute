import { ChevronRight } from 'lucide-react';
import './Footer.css';

const BENEFITS = [
  {
    title: 'Amostras de Cortesia',
    description: 'Duas miniaturas da Coleção Amadeirada em cada pedido.',
  },
  {
    title: 'Embalagem ALFA Atelier',
    description: 'Caixa rígida artesanal com assinatura em madeira nobre.',
  },
  {
    title: 'Entrega Expressa Segurada',
    description: 'Envio climatizado para todo o Brasil com rastreamento.',
  },
];

export function BenefitsBar() {
  return (
    <section className="alfa-benefits" aria-label="Serviços e Cortesia ALFA">
      <div className="alfa-benefits__grid">
        {BENEFITS.map((benefit) => (
          <div key={benefit.title} className="alfa-benefits__item">
            <div>
              <h3 className="alfa-benefits__title">{benefit.title}</h3>
              <p className="alfa-benefits__desc">{benefit.description}</p>
            </div>
            <ChevronRight size={16} strokeWidth={1.5} className="alfa-benefits__chevron" />
          </div>
        ))}
      </div>
    </section>
  );
}
