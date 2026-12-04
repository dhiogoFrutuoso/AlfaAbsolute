import { useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown, ChevronRight, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import './Footer.css';

export function Footer() {
  const [email, setEmail] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(null);
  const [isSitemapOpen, setIsSitemapOpen] = useState(false);
  const [isConciergeOpen, setIsConciergeOpen] = useState(false);

  const handleNewsletterSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setSubscribedEmail(trimmed);
    setEmail('');
  };

  return (
    <footer id="footer" className="alfa-footer">
      <div className="alfa-footer__top">
        <div className="alfa-footer__newsletter">
          <p className="alfa-footer__eyebrow">ALFA ATELIER NEWSLETTER</p>
          <h2 className="alfa-footer__heading">
            Receba convites para lançamentos, edições numeradas e notas do Atelier.
          </h2>

          {subscribedEmail ? (
            <div className="alfa-newsletter-success" role="status">
              <p>
                Inscrição confirmada para <strong>{subscribedEmail}</strong>. Você
                receberá em breve as novidades da Casa ALFA.
              </p>
              <button
                type="button"
                className="alfa-newsletter-reset"
                onClick={() => setSubscribedEmail(null)}
              >
                Alterar e-mail
              </button>
            </div>
          ) : (
            <form className="alfa-newsletter-form" onSubmit={handleNewsletterSubmit}>
              <label htmlFor="alfa-newsletter-email" className="alfa-sr-only">
                Seu endereço de e-mail
              </label>
              <input
                id="alfa-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu endereço de e-mail"
                className="alfa-newsletter-input"
              />
              <button type="submit" className="alfa-newsletter-submit">
                Inscrever-se
              </button>
            </form>
          )}
        </div>

        <div className="alfa-footer__columns">
          <div className="alfa-footer__col">
            <h3 className="alfa-footer__col-title">ALFA Boutiques</h3>
            <ul>
              <li>
                <a href="#footer">São Paulo — Jardins</a>
              </li>
              <li>
                <a href="#footer">Rio de Janeiro — Leblon</a>
              </li>
              <li>
                <a href="#footer">Curitiba — Batel</a>
              </li>
              <li>
                <a href="#footer">Agendar Consulta Olfativa</a>
              </li>
            </ul>
          </div>

          <div className="alfa-footer__col">
            <h3 className="alfa-footer__col-title">Serviços ao Cliente</h3>
            <ul>
              <li>
                <a href="#footer">Concierge ALFA</a>
              </li>
              <li>
                <a href="#footer">Prazos e Entregas</a>
              </li>
              <li>
                <a href="#footer">Trocas e Devoluções</a>
              </li>
              <li>
                <a href="#footer">Cuidados com seu Frasco</a>
              </li>
            </ul>
          </div>

          <div className="alfa-footer__col">
            <h3 className="alfa-footer__col-title">Termos Legais</h3>
            <ul>
              <li>
                <Link to="/politica-de-privacidade">Política de Privacidade</Link>
              </li>
              <li>
                <Link to="/termos-de-uso">Termos de Uso</Link>
              </li>
              <li>
                <Link to="/politica-de-privacidade">Gestão de Cookies</Link>
              </li>
              <li>
                <button
                  type="button"
                  className="alfa-sitemap-toggle"
                  onClick={() => setIsSitemapOpen((prev) => !prev)}
                  aria-expanded={isSitemapOpen}
                >
                  <span>Site map</span>
                  <ChevronDown
                    size={13}
                    strokeWidth={1.6}
                    className={`alfa-chevron ${isSitemapOpen ? 'is-rotated' : ''}`}
                  />
                </button>
              </li>
            </ul>

            {isSitemapOpen && (
              <div className="alfa-sitemap-list">
                <a href="#top">Fragrâncias Masculinas</a>
                <a href="#top">Alfa Absolute</a>
                <a href="#top">Alfa Noir</a>
                <a href="#top">Alfa Cedro</a>
                <a href="#top">Alfa Vetiver</a>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="alfa-footer__bottom">
        <div className="alfa-footer__social">
          <span className="alfa-footer__meta-label">Siga-nos</span>
          <a href="#footer">Instagram</a>
          <a href="#footer">YouTube</a>
        </div>

        <span className="alfa-footer__wordmark">
          <img
            src="/images/alfa-logo.png"
            alt=""
            className="alfa-footer__logo"
            aria-hidden="true"
          />
          <span>ALFA</span>
        </span>

        <button type="button" className="alfa-footer__region">
          <span>Brasil (Português)</span>
          <ChevronRight size={14} strokeWidth={1.5} />
        </button>
      </div>

      <div className="alfa-concierge-wrap">
        {isConciergeOpen && (
          <div className="alfa-concierge-popover" role="dialog" aria-label="Concierge ALFA">
            <p className="alfa-concierge-popover__title">Concierge Olfativo ALFA</p>
            <p className="alfa-concierge-popover__copy">
              Especialistas disponíveis de segunda a sábado, das 10h às 20h, para
              orientar sua escolha entre Carvalho, Oud, Cedro e Vetiver.
            </p>
          </div>
        )}

        <button
          type="button"
          className="alfa-concierge-btn"
          onClick={() => setIsConciergeOpen((prev) => !prev)}
          aria-label="Abrir Concierge ALFA"
          aria-expanded={isConciergeOpen}
        >
          <MessageSquare size={18} strokeWidth={1.6} />
        </button>
      </div>
    </footer>
  );
}
