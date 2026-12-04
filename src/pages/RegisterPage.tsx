import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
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

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
const MIN_PASSWORD_LENGTH = 6;

export function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalModalDoc, setLegalModalDoc] = useState<LegalDocKey | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    void preloadRecaptcha();
  }, []);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handlePasswordKeyEvent = (event: KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(event.getModifierState('CapsLock'));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!USERNAME_REGEX.test(trimmedUsername)) {
      setErrorMessage(
        'O nome de usuário deve ter de 3 a 30 caracteres (letras, números, ".", "_" ou "-").',
      );
      return;
    }

    if (!trimmedEmail) {
      setErrorMessage('Informe um endereço de e-mail válido.');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`A senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }

    if (!acceptedTerms) {
      setErrorMessage('Você deve ler e concordar com os Termos de Uso e a Política de Privacidade.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(trimmedUsername, trimmedEmail, password, acceptedTerms);
      navigate('/', { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiError || error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível criar sua conta no momento. Tente novamente.');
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
        <section className="alfa-auth-card" aria-labelledby="alfa-register-heading">
          <p className="alfa-auth-card__eyebrow">ALFA ATELIER • CADASTRO</p>
          <h1 id="alfa-register-heading" className="alfa-auth-card__title">
            Criar conta
          </h1>
          <p className="alfa-auth-card__subtitle">
            Crie sua identidade na Casa ALFA para acompanhar sua experiência com segurança.
          </p>

          {errorMessage && (
            <div className="alfa-auth-alert" role="alert" aria-live="assertive">
              <AlertCircle size={16} strokeWidth={1.6} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="alfa-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="alfa-field">
              <label htmlFor="register-username" className="alfa-field__label">
                Nome de usuário
              </label>
              <input
                id="register-username"
                name="username"
                type="text"
                autoComplete="nickname"
                required
                minLength={3}
                maxLength={30}
                disabled={isSubmitting}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex.: rafael.mendes"
                className="alfa-field__input"
              />
              <span className="alfa-field__hint">
                3 a 30 caracteres. Permitido: letras, números, ponto, sublinhado e hífen.
              </span>
            </div>

            <div className="alfa-field">
              <label htmlFor="register-email" className="alfa-field__label">
                E-mail
              </label>
              <input
                id="register-email"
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
              <label htmlFor="register-password" className="alfa-field__label">
                Senha
              </label>
              <div className="alfa-field__input-wrap">
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={handlePasswordKeyEvent}
                  onKeyUp={handlePasswordKeyEvent}
                  placeholder="Mínimo de 6 caracteres"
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

              <span className="alfa-field__hint">Mínimo de 6 caracteres.</span>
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
                  <span>Criando conta…</span>
                </>
              ) : (
                <span>Criar conta</span>
              )}
            </button>
          </form>

          <div className="alfa-auth-divider" />

          <div className="alfa-auth-switch">
            <span>Já possui uma conta?</span>
            <Link to="/login" className="alfa-auth-switch__link">
              Entrar
            </Link>
          </div>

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
