import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, MessageCircle } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { LegalModal } from '../components/LegalModal';
import { NavDrawer } from '../components/NavDrawer';
import type { LegalDocKey } from '../content/legalContent';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/api';
import { preloadRecaptcha } from '../services/recaptcha';
import './AuthPages.css';

function getWhatsAppUrl(): string | null {
  const raw = (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}`;
}

export function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalModalDoc, setLegalModalDoc] = useState<LegalDocKey | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const whatsappUrl = getWhatsAppUrl();
  const redirectTarget =
    (location.state as { from?: string } | null)?.from || '/';

  useEffect(() => {
    void preloadRecaptcha();
  }, []);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handlePasswordKeyEvent = (event: KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(event.getModifierState('CapsLock'));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Informe seu e-mail e sua senha para continuar.');
      return;
    }

    if (!acceptedTerms) {
      setErrorMessage('Você deve ler e concordar com os Termos de Uso e a Política de Privacidade.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(trimmedEmail, password, acceptedTerms);
      navigate(redirectTarget, { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiError || error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível entrar no momento. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="top" className="alfa-auth-page">
      <Header />
      <NavDrawer />

      <main className="alfa-auth-main">
        <section className="alfa-auth-card" aria-labelledby="alfa-login-heading">
          <p className="alfa-auth-card__eyebrow">ALFA ATELIER • ACESSO</p>
          <h1 id="alfa-login-heading" className="alfa-auth-card__title">
            Entrar na sua conta
          </h1>
          <p className="alfa-auth-card__subtitle">
            Acesse com seu e-mail e senha para manter sua sessão ativa no ALFA Atelier.
          </p>

          {errorMessage && (
            <div className="alfa-auth-alert" role="alert" aria-live="assertive">
              <AlertCircle size={16} strokeWidth={1.6} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="alfa-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="alfa-field">
              <label htmlFor="login-email" className="alfa-field__label">
                E-mail
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                disabled={isSubmitting}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="alfa-field__input"
              />
            </div>

            <div className="alfa-field">
              <label htmlFor="login-password" className="alfa-field__label">
                Senha
              </label>
              <div className="alfa-field__input-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={handlePasswordKeyEvent}
                  onKeyUp={handlePasswordKeyEvent}
                  placeholder="Digite sua senha"
                  className="alfa-field__input alfa-field__input--password"
                />
                <button
                  type="button"
                  className="alfa-field__toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={showPassword}
                  disabled={isSubmitting}
                >
                  {showPassword ? (
                    <EyeOff size={17} strokeWidth={1.5} />
                  ) : (
                    <Eye size={17} strokeWidth={1.5} />
                  )}
                </button>
              </div>

              {capsLockOn && (
                <p className="alfa-capslock-warning" role="status">
                  <AlertCircle size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span>Caps Lock está ativado.</span>
                </p>
              )}
            </div>

            <label className="alfa-terms-check">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                disabled={isSubmitting}
                required
              />
              <span>
                Li e concordo com os{' '}
                <button
                  type="button"
                  className="alfa-terms-check__link"
                  onClick={() => setLegalModalDoc('terms')}
                >
                  Termos de Uso
                </button>{' '}
                e a{' '}
                <button
                  type="button"
                  className="alfa-terms-check__link"
                  onClick={() => setLegalModalDoc('privacy')}
                >
                  Política de Privacidade
                </button>
                .
              </span>
            </label>

            <button
              type="submit"
              className="alfa-auth-submit"
              disabled={isSubmitting || !acceptedTerms}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} strokeWidth={1.8} className="alfa-spin" aria-hidden="true" />
                  <span>Entrando…</span>
                </>
              ) : (
                <span>Entrar</span>
              )}
            </button>
          </form>

          <div className="alfa-auth-divider" />

          <div className="alfa-auth-switch">
            <span>Ainda não possui conta?</span>
            <Link to="/register" className="alfa-auth-switch__link">
              Criar conta
            </Link>
          </div>

          {whatsappUrl && (
            <div className="alfa-auth-whatsapp">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="alfa-auth-whatsapp__link"
              >
                <MessageCircle size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>Falar pelo WhatsApp</span>
              </a>
            </div>
          )}

          <p className="alfa-auth-recaptcha-note">
            Protegido por reCAPTCHA v3. Aplicam-se a{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Política de Privacidade
            </a>{' '}
            e os{' '}
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
            >
              Termos de Serviço
            </a>{' '}
            do Google.
          </p>
        </section>
      </main>

      <Footer />
      <CartDrawer />
      <LegalModal docKey={legalModalDoc} onClose={() => setLegalModalDoc(null)} />
    </div>
  );
}
