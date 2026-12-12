import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { authAPIService } from '../../services/AuthAPIService';
import { LoginForm } from './LoginForm';
import { useNavigate, Link } from 'react-router-dom';

export const LoginPage = () => {
  const { login, loginWithToken, fido2Login, refreshUser, isAuthenticated, user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [needsNameSetup, setNeedsNameSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [savingName, setSavingName] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleToken = params.get('google_token');
    const oauthError = params.get('oauth_error');
    const needsName = params.get('needs_name') === '1';

    if (googleToken) {
      window.history.replaceState({}, '', '/login');
      if (needsName) {
        setNeedsNameSetup(true);
      }
      loginWithToken(googleToken);
      return;
    }

    if (oauthError) {
      window.history.replaceState({}, '', '/login');
      setError(oauthError);
    }
  }, [loginWithToken]);

  useEffect(() => {
    if (needsNameSetup && user) {
      setUsername((prev) => prev || (user as any).username || '');
    }
  }, [needsNameSetup, user]);

  useEffect(() => {
    if (isAuthenticated && !needsNameSetup) {
      navigate('/admin');
    }
  }, [isAuthenticated, needsNameSetup, user, navigate]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError('Please enter a username.');
      return;
    }
    setSavingName(true);
    setError(null);
    try {
      const res = await authAPIService.updateUserProfile({
        username: username.trim(),
      });
      if (!res.success) {
        throw new Error(res.messages?.[0] || 'Failed to save your username');
      }
      await refreshUser();
      setNeedsNameSetup(false);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSavingName(false);
    }
  };

  const handleSubmit = async (credentials: { email: string; password: string }) => {
    setIsPending(true);
    setError(null);
    try {
      await login(credentials);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setIsPending(false);
    }
  };

  const handleGoogleLogin = () => {
    setIsPending(true);
    setError(null);
    const defaultBaseUrl = import.meta.env.PROD ? '/api' : 'http://localhost:5001/api';
    const apiBase = import.meta.env.VITE_API_URL || defaultBaseUrl;
    window.location.href = `${apiBase}/auth/google/login`;
  };

  const handleFido2Login = async (email?: string) => {
    setIsPending(true);
    setError(null);
    try {
      await fido2Login(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Passkey login failed');
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 md:p-6 select-none font-sans">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px] md:h-[580px]">
        {/* Left Side: Brand & Visuals */}
        <div className="hidden md:flex md:col-span-5 bg-gradient-to-br from-orange-50 via-slate-50 to-orange-100/50 p-8 flex-col justify-between border-r border-slate-100 relative overflow-hidden">
          {/* Subtle decorative elements */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-orange-400/10 rounded-full blur-2xl -mr-16 -mt-16"></div>
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-blue-500/5 rounded-full blur-3xl -ml-20 -mb-20"></div>

          {/* Logo container */}
          <div className="flex flex-col items-center text-center space-y-6 my-auto justify-center flex-1">
            <Link to="/" title="Navigate to Storefront Home" className="cursor-pointer group flex flex-col items-center">
              <img 
                src="/images/logo.png" 
                alt="Himalaya Online Shop Logo" 
                className="max-w-[220px] h-auto object-contain transition-transform duration-300 group-hover:scale-105" 
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  const fb = document.getElementById('logo-fallback');
                  if (fb) fb.classList.remove('hidden');
                }}
              />
              {/* Fallback styling if logo doesn't load */}
              <div id="logo-fallback" className="hidden flex-col items-center space-y-2">
                <div className="p-4 bg-orange-500 text-white rounded-xl font-bold text-2xl shadow-md">H</div>
                <span className="font-bold text-xl text-slate-800 tracking-wider">HIMALAYA</span>
              </div>
            </Link>

            <div className="space-y-1.5 max-w-[240px]">
              <h3 className="text-slate-800 font-semibold text-sm tracking-tight">Portal Management</h3>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                Manage your e-commerce shop, view dashboard statistics, and handle customer communication efficiently.
              </p>
            </div>
          </div>

          {/* Footer inside Left Panel */}
          <div className="text-center text-slate-400 text-[10px]">
            &copy; {new Date().getFullYear()} Himalaya Online Shop.
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="col-span-1 md:col-span-7 flex flex-col justify-center p-8 md:px-14 md:py-12 bg-white relative">
          {/* Logo visible only on mobile */}
          <div className="flex justify-center mb-6 md:hidden">
            <Link to="/" title="Navigate to Storefront Home">
              <img 
                src="/images/logo.png" 
                alt="Himalaya Online Shop Logo" 
                className="max-w-[180px] h-auto object-contain"
              />
            </Link>
          </div>

          <div className="w-full max-w-sm mx-auto space-y-5">
            {needsNameSetup ? (
              <>
                <div className="text-center space-y-1">
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    Choose a Username
                  </h2>
                  <p className="text-xs text-slate-500">
                    Welcome! Enter a username to finish setting up your customer account.
                  </p>
                </div>

                <form onSubmit={handleSaveName} className="space-y-4">
                  <div className="space-y-1">
                    <label htmlFor="google-username" className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                      Username
                    </label>
                    <input
                      id="google-username"
                      type="text"
                      placeholder="e.g. karma_sherpa"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={savingName}
                      className="w-full px-3.5 py-2 border border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 transition-all text-xs disabled:opacity-60"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingName}
                    className="w-full bg-slate-900 text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-slate-800 focus:outline-none disabled:opacity-50 transition-all text-xs cursor-pointer shadow-md shadow-slate-900/10"
                  >
                    {savingName ? 'Saving...' : 'Continue'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight text-center">
                  Sign In
                </h2>

                <LoginForm
                  onSubmit={handleSubmit}
                  onSubmitGoogle={handleGoogleLogin}
                  onSubmitFido2={handleFido2Login}
                  isLoading={isPending}
                  error={error}
                  onRegisterClick={(role?: 'customer' | 'seller') =>
                    navigate(role === 'seller' ? '/register/seller' : '/register')
                  }
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
