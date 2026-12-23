import { useEffect, useState } from 'react';
import { useAuth } from '../context/authContext';
import './AuthModal.css';

export default function AuthModal({ isOpen, initialMode = 'login', onClose }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const isRegister = mode === 'register';
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      if (isRegister) {
        await register({ username, email, password });
      } else {
        await login({ identifier, password });
      }
      onClose();
    } catch (authError) {
      setError(authError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop auth-backdrop"
      onClick={isSubmitting ? undefined : onClose}
      role="presentation"
    >
      <section
        className="modal-dialog auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-header-title">
            <span className="auth-mark" aria-hidden="true">♟</span>
            <div>
              <h2 id="auth-title" className="modal-title-text">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="auth-subtitle">
                {isRegister
                  ? 'Save your games and keep your reviews close.'
                  : 'Sign in to continue to your chess workspace.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close authentication dialog"
          >
            ✕
          </button>
        </div>

        <form className="modal-body auth-form" onSubmit={handleSubmit}>
          {isRegister ? (
            <>
              <label className="auth-field">
                <span>Username</span>
                <input
                  autoComplete="username"
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_]{3,32}"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                />
              </label>
              <label className="auth-field">
                <span>Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
            </>
          ) : (
            <label className="auth-field">
              <span>Username or email</span>
              <input
                autoComplete="username"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            </label>
          )}

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 12 : undefined}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {isRegister && (
              <small>Use at least 12 characters.</small>
            )}
          </label>

          {error && (
            <p className="feedback-banner feedback-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Please wait...'
              : isRegister
                ? 'Create account'
                : 'Sign in'}
          </button>

          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to Chess Analyser?'}{' '}
            <button
              type="button"
              className="auth-link"
              onClick={() => {
                setMode(isRegister ? 'login' : 'register');
                setError('');
              }}
              disabled={isSubmitting}
            >
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
