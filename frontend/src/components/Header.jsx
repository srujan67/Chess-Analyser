import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/authContext';
import AuthModal from './AuthModal';

export default function Header({ onOpenImport, onOpenSavedGames }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState(null);
  const [logoutError, setLogoutError] = useState('');
  const headerRef = useRef(null);
  const { user, status, sessionError, logout } = useAuth();

  // Close menu when pressing Escape or clicking outside
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    const handleClickOutside = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isMenuOpen]);

  // Close menu automatically if screen is resized to desktop width
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768 && isMenuOpen) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMenuOpen]);

  const handleImportClick = () => {
    setIsMenuOpen(false);
    if (onOpenImport) {
      onOpenImport();
    }
  };

  const handleSavedGamesClick = () => {
    setIsMenuOpen(false);
    if (!user) {
      setAuthModalMode('login');
      return;
    }
    onOpenSavedGames?.();
  };

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      setIsMenuOpen(false);
    } catch (error) {
      setLogoutError(error.message);
    }
  };

  const openAuthModal = (mode) => {
    setIsMenuOpen(false);
    setAuthModalMode(mode);
  };

  return (
    <header className="header" ref={headerRef}>
      <div className="header-main-row">
        <div className="header-brand">
          <div className="header-logo" aria-hidden="true">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M9 15h6" />
              <path d="M12 12v6" />
            </svg>
          </div>
          <div>
            <h1 className="header-title">Chess Analyser</h1>
            <p className="header-tagline">
              Review your games and improve your play
            </p>
          </div>
        </div>

        {/* Desktop prominent Import PGN action */}
        <div className="header-actions">
          {user ? (
            <div className="header-account">
              <span className="header-account-name" title={user.email}>
                {user.username}
              </span>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          ) : status === 'loading' ? (
            <span className="auth-status" role="status">Checking account...</span>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => openAuthModal('login')}
            >
              Log in / Register
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline btn-saved-games"
            onClick={handleSavedGamesClick}
            title="Browse saved games"
          >
            Saved Games
          </button>
          <button
            type="button"
            className="btn btn-primary btn-import"
            onClick={onOpenImport}
            title="Import a game from PGN text or file"
          >
            <svg
              className="btn-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <line x1="9" y1="15" x2="12" y2="12" />
              <line x1="15" y1="15" x2="12" y2="12" />
            </svg>
            Import PGN
          </button>
        </div>

        {/* Mobile Hamburger Menu Toggle Button */}
        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          aria-expanded={isMenuOpen}
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-controls="mobile-nav-menu"
        >
          {isMenuOpen ? (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>
      </div>

      {(logoutError || (status === 'error' && sessionError)) && (
        <p className="feedback-banner feedback-error auth-header-error" role="alert">
          {logoutError || `Could not verify your session: ${sessionError}`}
        </p>
      )}

      {/* Collapsible Mobile Menu */}
      {isMenuOpen && (
        <nav
          id="mobile-nav-menu"
          className="mobile-nav-menu"
          aria-label="Mobile Navigation Menu"
        >
          <div className="mobile-nav-header">
            <span className="mobile-nav-title">Menu</span>
            <button
              type="button"
              className="mobile-nav-close-btn"
              onClick={() => setIsMenuOpen(false)}
              aria-label="Close menu"
              title="Close menu (Esc)"
            >
              ✕
            </button>
          </div>
          <div className="mobile-nav-items">
            {user ? (
              <>
                <span className="auth-status">
                  Signed in as <strong>{user.username}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-outline mobile-menu-item-btn"
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </>
            ) : status === 'loading' ? (
              <span className="auth-status" role="status">Checking account...</span>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-outline mobile-menu-item-btn"
                  onClick={() => openAuthModal('login')}
                >
                  Log in
                </button>
                <button
                  type="button"
                  className="btn btn-secondary mobile-menu-item-btn"
                  onClick={() => openAuthModal('register')}
                >
                  Create account
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-outline mobile-menu-item-btn"
              onClick={handleSavedGamesClick}
              title="Browse saved games"
            >
              Saved Games
            </button>
            <button
              type="button"
              className="btn btn-primary mobile-menu-item-btn"
              onClick={handleImportClick}
              title="Import a game from PGN text or file"
            >
              <svg
                className="btn-icon"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="12" y2="12" />
                <line x1="15" y1="15" x2="12" y2="12" />
              </svg>
              Import PGN
            </button>
          </div>
        </nav>
      )}
      {authModalMode !== null && (
        <AuthModal
          isOpen
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
        />
      )}
    </header>
  );
}
