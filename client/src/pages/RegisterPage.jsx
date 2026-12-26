import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function RegisterPage({ onNavigate }) {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (cleanName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await register(cleanName, cleanEmail, password);
      onNavigate('/');
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setBusy(false);
    }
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
            <span className="hidden text-xs text-slate-400 sm:inline">Already registered?</span>
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/login');
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              Log in
            </a>
          </div>
        </div>

        {/* Main 2-column content */}
        <main className="my-auto grid grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12">
          {/* Left info panel */}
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
              Join thousands of fans calling <span className="text-emerald-400">every over</span>.
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
              Create your free fan account in seconds to compete on the global prediction
              leaderboard and discuss every wicket and six in real time.
            </p>

            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>Predict 0–5, 6–10, or 11+ runs before each over locks</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>Earn 10 points for exact calls and 3 points for adjacent buckets</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>Safe, AI-moderated live fan chat with fair rate limiting</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                <span>Passwords hashed with bcrypt &amp; secured with JWT</span>
              </div>
            </div>
          </div>

          {/* Right register form card */}
          <div className="lg:col-span-6">
            <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl sm:p-8">
              <h2 className="text-xl font-bold text-white">Create your account</h2>
              <p className="mt-1 text-xs text-slate-400">
                New accounts start with the <span className="font-semibold text-emerald-300">fan</span> role.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Viraj Patel"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Email address
                  </label>
                  <input
                    id="reg-email"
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
                  <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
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

                <div>
                  <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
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
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? 'Creating account...' : 'Create Account'}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-slate-400">
                Already have an account?{' '}
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/login');
                  }}
                  className="font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Log in
                </a>
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
