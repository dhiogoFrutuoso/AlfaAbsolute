import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { NavDrawer } from '../components/NavDrawer';
import { getLegalDocument, type LegalDocKey } from '../content/legalContent';
import '../components/LegalModal.css';
import './LegalPage.css';

interface LegalPageProps {
  docKey: LegalDocKey;
}

export function LegalPage({ docKey }: LegalPageProps) {
  const doc = getLegalDocument(docKey);
  const otherPath = docKey === 'terms' ? '/politica-de-privacidade' : '/termos-de-uso';
  const otherLabel = docKey === 'terms' ? 'Política de Privacidade' : 'Termos de Uso';

  return (
    <div id="top" className="alfa-legal-page">
      <Header />
      <NavDrawer />

      <main className="alfa-legal-page__main">
        <div className="alfa-legal-page__top">
          <Link to="/" className="alfa-legal-page__back">
            <ArrowLeft size={15} strokeWidth={1.6} />
            <span>Voltar ao catálogo</span>
          </Link>
          <Link to={otherPath} className="alfa-legal-page__switch">
            Ver {otherLabel}
          </Link>
        </div>

        <article className="alfa-legal-page__card">
          <header className="alfa-legal-page__header">
            <p className="alfa-legal-modal__eyebrow">{doc.eyebrow}</p>
            <h1 className="alfa-legal-page__title">{doc.title}</h1>
            <p className="alfa-legal-modal__meta">
              Última atualização: {doc.updatedAt} • Versão {doc.version}
            </p>
          </header>

          <div className="alfa-legal-page__content">
            <p className="alfa-legal-intro">{doc.intro}</p>
            {doc.sections.map((section) => (
              <section key={section.heading} className="alfa-legal-section">
                <h2 className="alfa-legal-section__heading">{section.heading}</h2>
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
        </article>
      </main>

      <Footer />
      <CartDrawer />
    </div>
  );
}
