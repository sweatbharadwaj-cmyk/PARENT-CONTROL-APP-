import React, { useState } from 'react';
import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck, Smartphone, User } from 'lucide-react';

interface AuthGateProps {
  onLoginEmail: (email: string, password: string) => Promise<unknown>;
  onRegisterEmail: (name: string, email: string, password: string) => Promise<unknown>;
  onGoogleOrDemo: (provider: 'google' | 'demo') => Promise<unknown>;
  onSwitchToChildMode: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onLoginEmail,
  onRegisterEmail,
  onGoogleOrDemo,
  onSwitchToChildMode,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('parent@guardianshield.app');
  const [password, setPassword] = useState('Guardian@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLoginEmail(email, password);
      } else {
        await onRegisterEmail(name, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickEnter = async (provider: 'google' | 'demo') => {
    setError('');
    setSubmitting(true);
    try {
      await onGoogleOrDemo(provider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-6 sm:py-10">
      <div className="pointer-events-none absolute -top-28 left-1/4 h-96 w-96 rounded-full bg-sky-300/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 h-96 w-96 rounded-full bg-emerald-300/25 blur-3xl" />

      <div className="relative z-10 grid w-full max-w-5xl gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
        {/* Left AirDroid Crystal Intro (compact on mobile, ordered below sign-in on phones) */}
        <div className="order-2 space-y-4 lg:order-1 lg:col-span-6 lg:space-y-6">
          <div className="crystal-tile hidden items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold text-sky-800 sm:inline-flex">
            <ShieldCheck className="h-4 w-4 text-sky-600" />
            AirDroid Parental Control &amp; Pin Android
          </div>

          <h1 className="hidden font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:block sm:text-4xl">
            Crystal-Clear Parent &amp; Child Safety Ecosystem
          </h1>

          <p className="hidden max-w-lg text-sm leading-relaxed text-slate-600 sm:block">
            Manage 120+ child profiles, school GPS geofences, live screen mirror, app limits, and social alerts in real time.
          </p>

          <div className="grid grid-cols-3 gap-2.5 pt-1 sm:gap-3">
            <div className="crystal-tile rounded-2xl p-3 sm:p-4">
              <div className="font-mono-num text-lg font-extrabold text-sky-700 sm:text-xl">120+</div>
              <div className="mt-0.5 text-[11px] text-slate-600 sm:text-xs">Child Fleet</div>
            </div>
            <div className="crystal-tile rounded-2xl p-3 sm:p-4">
              <div className="font-mono-num text-lg font-extrabold text-emerald-600 sm:text-xl">GNSS</div>
              <div className="mt-0.5 text-[11px] text-slate-600 sm:text-xs">Exact ±2m</div>
            </div>
            <div className="crystal-tile rounded-2xl p-3 sm:p-4">
              <div className="font-mono-num text-lg font-extrabold text-indigo-600 sm:text-xl">2x2</div>
              <div className="mt-0.5 text-[11px] text-slate-600 sm:text-xs">Live Mirror</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToChildMode}
            className="crystal-btn-ice inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-sky-800 sm:w-auto"
          >
            <Smartphone className="h-4 w-4 text-sky-600" />
            Open Standalone Child Phone App
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right Crystal Sign-In Card (First above-the-fold on mobile) */}
        <div className="crystal-panel order-1 rounded-3xl p-5 sm:p-8 lg:order-2 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-sky-200/70 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Parent Sign-In' : 'Create Parent Account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Open AirDroid Parent + Child Dual Preview immediately
              </p>
            </div>
            <div className="flex shrink-0 rounded-xl border border-sky-200/80 bg-white/80 p-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  mode === 'login' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  mode === 'register' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleQuickEnter('google')}
              className="crystal-btn-ice flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-4 w-4 shrink-0 text-sky-600" />
              Continue with Google
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleQuickEnter('demo')}
              className="crystal-btn-emerald flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Enter Dual Preview
            </button>
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-sky-200/70" />
            <span className="text-[11px] font-semibold text-slate-400">Or with Email</span>
            <div className="h-px flex-1 bg-sky-200/70" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Parent Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-sky-600" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rajesh Sharma"
                    className="h-10 w-full rounded-xl border border-sky-200 bg-white/90 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Parent Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-sky-600" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-xl border border-sky-200 bg-white/90 pl-10 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-sky-600" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-sky-200 bg-white/90 pl-10 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="crystal-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60"
            >
              {submitting
                ? 'Signing In...'
                : mode === 'login'
                  ? 'Sign In to AirDroid Hub'
                  : 'Create Parent Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
