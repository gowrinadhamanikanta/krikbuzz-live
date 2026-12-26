import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Sparkles, Trophy, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

export default function LoginPage({ onNavigate }) {
  const { login } = useAuth();
  const [view, setView] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');
  const [info, setInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      onNavigate('/');
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestReset(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setDevCodeHint('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
      });
      setInfo(data.message || 'Reset code sent.');
      if (data.devResetCode) {
        setDevCodeHint(data.devResetCode);
      }
      setView('reset');
    } catch (err) {
      setError(err.message || 'Could not request password reset.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: {
          email: email.trim(),
          code: resetCode.trim(),
          newPassword,
        },
      });
      setView('login');
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setDevCodeHint('');
      setInfo(data.message || 'Password updated! Please log in.');
    } catch (err) {
      setError(err.message || 'Invalid or expired reset code.');
    } finally {
      setBusy(false);
    }
  }

  function backToLogin() {
    setView('login');
    setError('');
    setInfo('');
    setDevCodeHint('');
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition hover:text-emerald-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Live Match
          </a>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-slate-400 sm:inline">New to Krikbuzz Live?</span>
            <a
              href="/register"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/register');
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              Create Account
            </a>
          </div>
        </div>

        {/* Main 2-column content */}
        <main className="my-auto grid grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12">
          {/* Left branding panel */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-3">
              <img
                src="/favicon.png"
                alt="Krikbuzz Live logo"
                className="h-11 w-11 rounded-2xl border border-slate-700/80 object-cover shadow-lg shadow-slate-950/60"
              />
              <div>
                <p className="text-xl font-extrabold tracking-tight text-white">
                  Krikbuzz <span className="text-emerald-400">Live</span>
                </p>
                <p className="text-xs text-slate-400">Real-Time Cricket Match Centre with AI</p>
              </div>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Welcome back to every <span className="text-emerald-400">live delivery</span>.
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
              Log in to lock next-over predictions, climb the live fan leaderboard, join the
              AI-moderated chat, and ask grounded questions directly from stored match data.
            </p>

            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>Sub-second score updates with ordered reconnect replay</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>10 pts for exact over predictions, 3 pts for adjacent</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>Non-blocking AI commentary &amp; grounded Ask the Match Q&amp;A</span>
              </li>
            </ul>
          </div>

          {/* Right auth card */}
          <div className="lg:col-span-6">
            <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl sm:p-8">
              {view === 'login' && (
                <>
                  <h2 className="text-xl font-bold text-white">Log in</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Enter your email and password to access your account.
                  </p>

                  {info && (
                    <div
                      role="status"
                      className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                      <span>{info}</span>
                    </div>
                  )}

                  <form onSubmit={handleLogin} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                        Email address
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="login-password" className="text-xs font-medium text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setView('forgot');
                            setError('');
                            setInfo('');
                          }}
                          className="text-xs font-medium text-emerald-400 transition hover:text-emerald-300"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-3.5 pr-10 text-sm text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {busy ? 'Signing in...' : 'Log in'}
                    </button>
                  </form>

                  <p className="mt-5 text-center text-xs text-slate-400">
                    Don&apos;t have an account?{' '}
                    <a
                      href="/register"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('/register');
                      }}
                      className="font-semibold text-emerald-400 hover:text-emerald-300"
                    >
                      Sign up free
                    </a>
                  </p>
                </>
              )}

              {view === 'forgot' && (
                <>
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-bold text-white">Forgot password?</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Enter your registered email and we&apos;ll generate a 6-digit reset code.
                  </p>

                  <form onSubmit={handleRequestReset} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                        Email address
                      </label>
                      <input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
                    >
                      {busy ? 'Sending code...' : 'Send Reset Code'}
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={backToLogin}
                    className="mt-5 flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-emerald-300"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Log in
                  </button>
                </>
              )}

              {view === 'reset' && (
                <>
                  <h2 className="text-xl font-bold text-white">Reset your password</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Enter the 6-digit code for <strong className="text-slate-200">{email}</strong> and
                    choose a new password.
                  </p>

                  {info && (
                    <div
                      role="status"
                      className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-950/35 px-3.5 py-2.5 text-xs text-emerald-200"
                    >
                      <p>{info}</p>
                      {devCodeHint && (
                        <p className="mt-1 font-mono text-sm font-bold tracking-widest text-amber-300">
                          Dev code: {devCodeHint}
                        </p>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleResetPassword} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="reset-code" className="mb-1.5 block text-xs font-medium text-slate-300">
                        6-digit Reset Code
                      </label>
                      <input
                        id="reset-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm tracking-widest text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="reset-new-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
                        New Password
                      </label>
                      <input
                        id="reset-new-pw"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="reset-confirm-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
                        Confirm New Password
                      </label>
                      <input
                        id="reset-confirm-pw"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
                    >
                      {busy ? 'Updating password...' : 'Reset Password'}
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={backToLogin}
                    className="mt-5 flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-emerald-300"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Log in
                  </button>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
