import { useEffect } from 'react';
import { X } from 'lucide-react';
import { getLegalDocument, type LegalDocKey } from '../content/legalContent';
import './LegalModal.css';

interface LegalModalProps {
  docKey: LegalDocKey | null;
  onClose: () => void;
}

export function LegalModal({ docKey, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!docKey) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [docKey, onClose]);

  if (!docKey) return null;

  const doc = getLegalDocument(docKey);

  return (
    <div className="alfa-legal-overlay" onClick={onClose} role="presentation">
      <div
        className="alfa-legal-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alfa-legal-modal-title"
      >
        <div className="alfa-legal-modal__header">
          <div>
            <p className="alfa-legal-modal__eyebrow">{doc.eyebrow}</p>
            <h2 id="alfa-legal-modal-title" className="alfa-legal-modal__title">
              {doc.title}
            </h2>
            <p className="alfa-legal-modal__meta">
              Última atualização: {doc.updatedAt} • Versão {doc.version}
            </p>
          </div>
          <button
            type="button"
            className="alfa-legal-modal__close"
            onClick={onClose}
            aria-label="Fechar documento"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="alfa-legal-modal__body">
          <p className="alfa-legal-intro">{doc.intro}</p>
          {doc.sections.map((section) => (
            <section key={section.heading} className="alfa-legal-section">
              <h3 className="alfa-legal-section__heading">{section.heading}</h3>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="alfa-legal-section__p">
                  {p}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="alfa-legal-section__list">
                  {section.bullets.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="alfa-legal-modal__footer">
          <button type="button" className="alfa-legal-modal__btn" onClick={onClose}>
            Fechar leitura
          </button>
        </div>
      </div>
    </div>
  );
}
