import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { NavDrawer } from '../components/NavDrawer';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/api';
import { preloadRecaptcha } from '../services/recaptcha';
import './AuthPages.css';

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;

function evaluatePassword(password: string) {
  return {
    minLength: password.length >= 8,
    hasLower: /[a-z]/.test(password),
    hasUpper: /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^a-zA-Z0-9]/.test(password),
  };
}

export function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  const rules = evaluatePassword(password);
  const isPasswordStrong =
    rules.minLength &&
    rules.hasLower &&
    rules.hasUpper &&
    rules.hasNumber &&
    rules.hasSpecial;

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

    if (!isPasswordStrong) {
      setErrorMessage('A senha ainda não atende a todos os requisitos mínimos de segurança.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(trimmedUsername, trimmedEmail, password);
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
                autoComplete="username"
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
                  placeholder="Crie uma senha forte"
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

              <div className="alfa-password-rules" aria-label="Requisitos de força da senha">
                <span className={`alfa-password-rule ${rules.minLength ? 'is-met' : ''}`}>
                  <span className="alfa-password-rule__dot" aria-hidden="true" />
                  Mínimo 8 caracteres
                </span>
                <span className={`alfa-password-rule ${rules.hasUpper ? 'is-met' : ''}`}>
                  <span className="alfa-password-rule__dot" aria-hidden="true" />
                  Letra maiúscula
                </span>
                <span className={`alfa-password-rule ${rules.hasLower ? 'is-met' : ''}`}>
                  <span className="alfa-password-rule__dot" aria-hidden="true" />
                  Letra minúscula
                </span>
                <span className={`alfa-password-rule ${rules.hasNumber ? 'is-met' : ''}`}>
                  <span className="alfa-password-rule__dot" aria-hidden="true" />
                  Número
                </span>
                <span className={`alfa-password-rule ${rules.hasSpecial ? 'is-met' : ''}`}>
                  <span className="alfa-password-rule__dot" aria-hidden="true" />
                  Caractere especial
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="alfa-auth-submit"
              disabled={isSubmitting}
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
    </div>
  );
}
