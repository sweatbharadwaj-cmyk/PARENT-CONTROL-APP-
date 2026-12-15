import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  ExternalLink,
  HardDrive,
  Mail,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  GCP_OAUTH_AUDIENCE_URL,
  formatGoogleAuthError,
} from '../firebase';

interface AuthGateProps {
  modeContext?: 'parent' | 'child';
  authNotice?: string | null;
  onGoogleSignIn: (loginHint?: string) => Promise<unknown>;
  onGoogleSignInCloudOnly?: (loginHint?: string) => Promise<unknown>;
  onGoogleSignInRedirect?: (loginHint?: string) => Promise<unknown>;
  onSwitchRoleMode: () => void;
}

const GoogleGLogo: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
    />
  </svg>
);

export const AuthGate: React.FC<AuthGateProps> = ({
  modeContext = 'parent',
  authNotice,
  onGoogleSignIn,
  onGoogleSignInCloudOnly,
  onGoogleSignInRedirect,
  onSwitchRoleMode,
}) => {
  const [authTab, setAuthTab] = useState<'signin' | 'register'>('signin');
  const [gmailHint, setGmailHint] = useState('');
  const [error, setError] = useState('');
  const [popupBlockedOrClosed, setPopupBlockedOrClosed] = useState(false);
  const [show403Guide, setShow403Guide] = useState(false);
  const [submitting, setSubmitting] = useState<'full' | 'cloud' | 'redirect' | null>(null);

  const handleGoogleConnect = async () => {
    setError('');
    setPopupBlockedOrClosed(false);
    setSubmitting('full');
    try {
      await onGoogleSignIn(gmailHint.trim() || undefined);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setPopupBlockedOrClosed(formatted.isPopupIssue);
      if (formatted.isAccessDenied || formatted.isPopupIssue) {
        setShow403Guide(true);
      }
    } finally {
      setSubmitting(null);
    }
  };

  const handleCloudOnlyConnect = async () => {
    if (!onGoogleSignInCloudOnly) return;
    setError('');
    setPopupBlockedOrClosed(false);
    setSubmitting('cloud');
    try {
      await onGoogleSignInCloudOnly(gmailHint.trim() || undefined);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setPopupBlockedOrClosed(formatted.isPopupIssue);
      if (formatted.isAccessDenied || formatted.isPopupIssue) {
        setShow403Guide(true);
      }
    } finally {
      setSubmitting(null);
    }
  };

  const handleRedirectConnect = async () => {
    if (!onGoogleSignInRedirect) return;
    setError('');
    setSubmitting('redirect');
    try {
      await onGoogleSignInRedirect(gmailHint.trim() || undefined);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setSubmitting(null);
    }
  };

  const isChildMode = modeContext === 'child';
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const isBusy = submitting !== null;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 text-slate-900 sm:py-12">
      <div className="relative z-10 w-full max-w-[520px] space-y-5">
        {/* Main Porcelain AirDroid Google Sign-In / Register Card */}
        <div className="crystal-panel rounded-[30px] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-3">
              <div
                className={`${
                  isChildMode ? 'airdroid-badge-emerald' : 'airdroid-badge-sky'
                } flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl`}
              >
                <ShieldCheck className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold text-slate-900">
                  {isChildMode ? 'GuardianShield Child App' : 'GuardianShield'}
                </h1>
                <p className="text-xs font-medium text-slate-500">
                  {isChildMode
                    ? 'Sign in with your Parent Google Email'
                    : 'OwnDroid · Acutis VPN · CST · KidSafe'}
                </p>
              </div>
            </div>

            {!isChildMode && (
              <div className="crystal-track flex shrink-0 rounded-2xl p-1">
                <button
                  type="button"
                  onClick={() => setAuthTab('signin')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    authTab === 'signin'
                      ? 'crystal-btn-primary'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    authTab === 'register'
                      ? 'crystal-btn-primary'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Register
                </button>
              </div>
            )}
          </div>

          <div className="mt-5">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              {isChildMode
                ? 'Connect This Child Phone to Your Family Gmail'
                : authTab === 'signin'
                  ? 'Sign In Directly with Google'
                  : 'Register Your Family Account with Google'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {isChildMode
                ? 'Sign in using the same Parent Google email. Every child profile registered under that email loads automatically from Cloud Firestore.'
                : 'One Google account creates your Parent Cloud Console, links every child phone you add to the same email, and unlocks real Google Drive backups.'}
            </p>
          </div>

          {/* Optional Gmail Input (sets login_hint to skip Google's Passkey error prompt) */}
          <div className="mt-4">
            <label
              htmlFor="google-login-hint"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Your Gmail Address{' '}
              <span className="font-medium text-slate-400">(optional — skips Passkey prompt)</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-blue-600" />
              <input
                id="google-login-hint"
                type="email"
                value={gmailHint}
                onChange={(e) => setGmailHint(e.target.value)}
                placeholder="yourname@gmail.com"
                autoComplete="email"
                className="crystal-input h-11 w-full rounded-xl pl-10 pr-3 text-sm"
              />
            </div>
          </div>

          {(authNotice || error) && (
            <div className="crystal-chip-rose mt-4 space-y-2.5 rounded-2xl px-4 py-3 text-xs font-semibold">
              <p className="leading-relaxed">{error || authNotice}</p>
              {popupBlockedOrClosed && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {onGoogleSignInRedirect && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRedirectConnect()}
                      className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sign in via Redirect
                    </button>
                  )}
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-blue-600" />
                    Open Full Tab
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Official-Style Google Sign-In / Register Button (Firestore + Google Drive) */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleGoogleConnect()}
            className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-extrabold text-slate-800 shadow-[0_6px_18px_rgba(15,23,42,0.08)] transition hover:border-blue-300 hover:bg-blue-50/40 active:scale-[0.99] disabled:opacity-60"
          >
            <GoogleGLogo />
            <span>
              {submitting === 'full'
                ? 'Connecting Google Account & Drive...'
                : isChildMode
                  ? 'Sign in with Google (Child Phone)'
                  : authTab === 'register'
                    ? 'Register with Google'
                    : 'Sign in with Google'}
            </span>
          </button>

          {/* Secondary Cloud-Sync-Only Google Sign-In (skips Drive scope upfront; connect Drive inside app anytime) */}
          {onGoogleSignInCloudOnly && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleCloudOnlyConnect()}
              className="crystal-btn-ice mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold text-slate-700 disabled:opacity-60"
            >
              <Cloud className="h-4 w-4 text-blue-600" />
              <span>
                {submitting === 'cloud'
                  ? 'Signing in to Cloud Firestore...'
                  : 'Sign in with Google (Cloud Sync Only — Connect Drive Later)'}
              </span>
            </button>
          )}

          {/* Error 403: access_denied (Google Testing Mode) 1-Click Fix Strip */}
          <div className="crystal-chip-amber mt-3.5 rounded-2xl p-3">
            <button
              type="button"
              aria-expanded={show403Guide}
              onClick={() => setShow403Guide((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left text-xs font-extrabold text-amber-950"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                Seeing &ldquo;Error 403: access_denied&rdquo; on Google Sign-In?
              </span>
              {show403Guide ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-amber-700" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-amber-700" />
              )}
            </button>

            {show403Guide && (
              <div className="mt-2.5 space-y-2 border-t border-amber-200/80 pt-2.5 text-[11px] leading-relaxed text-amber-950">
                <p>
                  Google Cloud project <strong className="font-mono-num">{FIREBASE_PROJECT_ID}</strong>{' '}
                  is in <strong>Testing</strong> mode, so Google blocks any Gmail not listed in{' '}
                  <strong>Test users</strong>. Fix it once in 10 seconds:
                </p>
                <ol className="list-decimal space-y-1 pl-4 font-medium">
                  <li>
                    Open Google Cloud Console below → under <strong>Test users</strong>, click{' '}
                    <strong>+ Add users</strong> → enter your Gmail &amp; click <strong>Save</strong>{' '}
                    (or click <strong>Publish App</strong> for any Gmail).
                  </li>
                  <li>
                    Return here and tap <strong>Sign in with Google</strong> again.
                  </li>
                </ol>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={GCP_OAUTH_AUDIENCE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[11px] font-extrabold whitespace-nowrap"
                  >
                    Open Google Cloud Test Users
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {isInIframe && (
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                    >
                      Open Full Tab
                      <ExternalLink className="h-3 w-3 text-blue-600" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Helpful tip for Google Passkey warning */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
            <span>
              Passkey error? Enter Gmail above or tap <strong>Try another way → Password</strong>.
            </span>
            {isInIframe && (
              <a
                href={typeof window !== 'undefined' ? window.location.href : '/'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-bold text-blue-600 hover:underline"
              >
                Open Full Tab
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* Real Cloud & Google Drive Benefits List */}
          <div className="mt-5 space-y-2.5">
            <div className="crystal-tile flex items-start gap-3 rounded-2xl p-3">
              <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">Same Gmail Links Parent &amp; All Children:</strong>{' '}
                Add children in Parent App, then sign into the same Gmail on each child&apos;s phone
                to sync GPS, locks &amp; SOS live.
              </div>
            </div>
            <div className="crystal-tile flex items-start gap-3 rounded-2xl p-3">
              <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">Real Google Drive Backup Vault:</strong>{' '}
                Syncs child safety reports, GPS logs, OwnDroid &amp; Acutis rules straight to your{' '}
                <strong>GuardianShield Family Backups</strong> Drive folder.
              </div>
            </div>
            <div className="crystal-tile flex items-start gap-3 rounded-2xl p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
              <div className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">100% Real Account Data:</strong>{' '}
                No fake demo children. Only the real child devices you register under your Google
                email appear here.
              </div>
            </div>
          </div>
        </div>

        {/* AirDroid Sapphire Parent <-> Child Switcher Card */}
        <div className="crystal-hero rounded-[28px] p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/25 bg-white/12 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <MonitorPlay className="h-4 w-4" />
                Parent Control App
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-blue-50">
                Manage all children under your Gmail: OwnDroid locks, Acutis DNS VPN, CST limits,
                GPS, Calls &amp; Google Drive backups.
              </p>
            </div>
            <div className="rounded-2xl border border-white/25 bg-white/12 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Smartphone className="h-4 w-4" />
                Child App (/?mode=child)
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-blue-50">
                Sign in with the same Parent Gmail on the child&apos;s phone — PIN{' '}
                <strong>2468</strong> anti-uninstall, Emergency SOS &amp; Study Timer.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchRoleMode}
            className="crystal-btn-hero-white mt-3.5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold"
          >
            <Smartphone className="h-4 w-4 text-blue-600" />
            {isChildMode
              ? 'Switch to Parent Control App Sign-In'
              : 'Open Standalone Child Phone App (/?mode=child)'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
