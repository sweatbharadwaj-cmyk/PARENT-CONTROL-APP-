import React, { useMemo, useState } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  MonitorPlay,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
} from 'lucide-react';
import { formatGoogleAuthError } from '../firebase';
import { validateInternationalPhone } from '../shared/safetyRules';
import { Google1Logo } from './Google1Logo';
import { InternationalPhoneInput } from './InternationalPhoneInput';

export interface ServerOtpDispatchResult {
  ok: true;
  challengeId: string;
  purpose: 'register' | 'login';
  e164: string;
  formatted: string;
  deliveryMode: 'sms';
  expiresInSec: number;
}

type ActiveOtpChallenge =
  | {
      channel: 'twilio';
      challengeId: string;
      purpose: 'register' | 'login';
      e164: string;
      formatted: string;
    }
  | {
      channel: 'firebase';
      confirmation: ConfirmationResult;
      purpose: 'register' | 'login';
      e164: string;
      formatted: string;
    };

interface AuthGateProps {
  modeContext?: 'parent' | 'child';
  authNotice?: string | null;
  onGoogleSignIn: (loginHint?: string) => Promise<unknown>;
  onGoogleSignInCloudOnly?: (loginHint?: string) => Promise<unknown>;
  onGoogleSignInRedirect?: (loginHint?: string) => Promise<unknown>;
  onServerEmailLogin: (identifier: string, password: string, countryIso?: string) => Promise<unknown>;
  onRegisterAccount: (
    payload: {
      name: string;
      email: string;
      phone: string;
      countryIso: string;
      password: string;
      provider: 'email' | 'phone';
    },
    options?: { enterImmediately?: boolean }
  ) => Promise<unknown>;
  onGetAuthCapabilities?: () => Promise<{
    ok: true;
    twilioSmsEnabled: boolean;
    firebasePhoneAuthEnabled: boolean;
    maxProfiles: number;
  }>;
  onCheckRegistrationAvailable?: (payload: {
    name: string;
    email: string;
    phone: string;
    countryIso: string;
    password: string;
  }) => Promise<{ ok: boolean; e164: string; formatted: string }>;
  onCheckRegisteredPhone?: (
    phone: string,
    countryIso: string
  ) => Promise<{ ok: boolean; e164: string; name?: string }>;
  onSendServerOtp: (payload: {
    purpose: 'register' | 'login';
    phone: string;
    countryIso: string;
    name?: string;
    email?: string;
    password?: string;
  }) => Promise<ServerOtpDispatchResult>;
  onVerifyServerOtp: (challengeId: string, otpCode: string) => Promise<unknown>;
  onSendFirebaseOtp?: (phoneE164: string, containerId?: string) => Promise<ConfirmationResult>;
  onConfirmFirebaseOtp?: (
    confirmation: ConfirmationResult,
    otpCode: string
  ) => Promise<{ idToken: string }>;
  onRegisterWithFirebasePhone?: (payload: {
    idToken: string;
    name: string;
    email: string;
    password: string;
  }) => Promise<unknown>;
  onCompletePhoneLogin?: (idToken: string) => Promise<unknown>;
  onSwitchRoleMode: () => void;
}

type AuthMethod = 'google' | 'email' | 'phone';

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
  onServerEmailLogin,
  onRegisterAccount,
  onGetAuthCapabilities,
  onCheckRegistrationAvailable,
  onCheckRegisteredPhone,
  onSendServerOtp,
  onVerifyServerOtp,
  onSendFirebaseOtp,
  onConfirmFirebaseOtp,
  onRegisterWithFirebasePhone,
  onCompletePhoneLogin,
  onSwitchRoleMode,
}) => {
  const [authTab, setAuthTab] = useState<'signin' | 'register'>('signin');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('google');

  const [gmailHint, setGmailHint] = useState('');
  const [popupBlockedOrClosed, setPopupBlockedOrClosed] = useState(false);

  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [countryIso, setCountryIso] = useState('IN');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);

  const [otpChallenge, setOtpChallenge] = useState<ActiveOtpChallenge | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState('');
  const [submitting, setSubmitting] = useState<string | null>(null);

  const phoneValidation = useMemo(
    () => validateInternationalPhone(phoneDigits, countryIso),
    [phoneDigits, countryIso]
  );

  const resetMessages = () => {
    setError('');
    setSuccessInfo('');
    setPopupBlockedOrClosed(false);
  };

  const handleSwitchTab = (nextTab: 'signin' | 'register') => {
    setAuthTab(nextTab);
    setOtpChallenge(null);
    setOtpCode('');
    setPhoneTouched(false);
    resetMessages();
  };

  const handleSwitchMethod = (nextMethod: AuthMethod) => {
    setAuthMethod(nextMethod);
    setOtpChallenge(null);
    setOtpCode('');
    setPhoneTouched(false);
    resetMessages();
  };

  const handleGoogleConnect = async () => {
    resetMessages();
    setSubmitting('google-main');
    try {
      await onGoogleSignIn(gmailHint.trim() || undefined);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setPopupBlockedOrClosed(formatted.isPopupIssue);
    } finally {
      setSubmitting(null);
    }
  };

  const handleDriveConnect = async () => {
    if (!onGoogleSignInCloudOnly) return;
    resetMessages();
    setSubmitting('google-drive');
    try {
      await onGoogleSignInCloudOnly(gmailHint.trim() || undefined);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setPopupBlockedOrClosed(formatted.isPopupIssue);
    } finally {
      setSubmitting(null);
    }
  };

  const handleRedirectConnect = async () => {
    if (!onGoogleSignInRedirect) return;
    resetMessages();
    setSubmitting('redirect');
    try {
      await onGoogleSignInRedirect(gmailHint.trim() || undefined);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setSubmitting(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (authTab === 'register') {
      setPhoneTouched(true);
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (!emailInput.trim().includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!phoneValidation.valid) {
        setError(phoneValidation.error || 'Please enter a valid mobile number.');
        return;
      }
      if (passwordInput.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      setSubmitting('email-register');
      try {
        await onRegisterAccount(
          {
            name: fullName.trim(),
            email: emailInput.trim().toLowerCase(),
            phone: phoneValidation.e164,
            countryIso,
            password: passwordInput,
            provider: 'email',
          },
          { enterImmediately: true }
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to register account.');
      } finally {
        setSubmitting(null);
      }
      return;
    }

    if (!loginIdentifier.trim() || !passwordInput) {
      setError('Please enter your registered email or mobile number and password.');
      return;
    }
    setSubmitting('email-login');
    try {
      await onServerEmailLogin(loginIdentifier.trim(), passwordInput, countryIso);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(null);
    }
  };

  const dispatchOtpChallenge = async () => {
    resetMessages();
    setPhoneTouched(true);

    if (!phoneValidation.valid) {
      setError(phoneValidation.error || 'Please enter a valid international mobile number.');
      return;
    }

    if (authTab === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name before requesting an SMS OTP.');
        return;
      }
      if (!emailInput.trim().includes('@')) {
        setError('Please enter a valid email address for account recovery.');
        return;
      }
      if (passwordInput.length < 6) {
        setError('Please set a password (at least 6 characters) for your account.');
        return;
      }
    }

    setSubmitting('phone-send');
    try {
      const purpose: 'register' | 'login' = authTab === 'register' ? 'register' : 'login';
      let useTwilio = false;

      if (onGetAuthCapabilities) {
        const caps = await onGetAuthCapabilities();
        useTwilio = Boolean(caps.twilioSmsEnabled);
      }

      if (useTwilio) {
        const challenge = await onSendServerOtp({
          purpose,
          phone: phoneValidation.e164,
          countryIso,
          name: purpose === 'register' ? fullName.trim() : undefined,
          email: purpose === 'register' ? emailInput.trim().toLowerCase() : undefined,
          password: purpose === 'register' ? passwordInput : undefined,
        });
        setOtpChallenge({
          channel: 'twilio',
          challengeId: challenge.challengeId,
          purpose: challenge.purpose,
          e164: challenge.e164,
          formatted: challenge.formatted,
        });
        setOtpCode('');
        setSuccessInfo(`A real 6-digit SMS code was sent to ${challenge.formatted}.`);
        return;
      }

      // Carrier SMS via Firebase Phone Authentication (strictly Register-First)
      if (purpose === 'register') {
        if (onCheckRegistrationAvailable) {
          await onCheckRegistrationAvailable({
            name: fullName.trim(),
            email: emailInput.trim().toLowerCase(),
            phone: phoneValidation.e164,
            countryIso,
            password: passwordInput,
          });
        }
      } else if (onCheckRegisteredPhone) {
        await onCheckRegisteredPhone(phoneValidation.e164, countryIso);
      }

      if (!onSendFirebaseOtp) {
        throw new Error('SMS verification service is not configured yet.');
      }

      const confirmation = await onSendFirebaseOtp(phoneValidation.e164, 'recaptcha-container');
      setOtpChallenge({
        channel: 'firebase',
        confirmation,
        purpose,
        e164: phoneValidation.e164,
        formatted: phoneValidation.formatted,
      });
      setOtpCode('');
      setSuccessInfo(
        `A 6-digit SMS verification code was sent to ${phoneValidation.formatted}. Enter the code from your SMS inbox below.`
      );
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
    } finally {
      setSubmitting(null);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await dispatchOtpChallenge();
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    resetMessages();
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the exact 6-digit SMS verification code.');
      return;
    }
    setSubmitting('phone-verify');
    try {
      if (otpChallenge.channel === 'twilio') {
        await onVerifyServerOtp(otpChallenge.challengeId, cleanOtp);
      } else {
        if (!onConfirmFirebaseOtp) {
          throw new Error('Phone verification service is unavailable.');
        }
        const { idToken } = await onConfirmFirebaseOtp(otpChallenge.confirmation, cleanOtp);
        if (otpChallenge.purpose === 'register') {
          if (!onRegisterWithFirebasePhone) {
            throw new Error('Phone registration handler is unavailable.');
          }
          await onRegisterWithFirebasePhone({
            idToken,
            name: fullName.trim(),
            email: emailInput.trim().toLowerCase(),
            password: passwordInput,
          });
        } else {
          if (!onCompletePhoneLogin) {
            throw new Error('Phone sign-in handler is unavailable.');
          }
          await onCompletePhoneLogin(idToken);
        }
      }
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
    } finally {
      setSubmitting(null);
    }
  };

  const isChildMode = modeContext === 'child';
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const isBusy = submitting !== null;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden px-3 py-6 text-[#241242] sm:px-4 sm:py-10">
      <div className="relative z-10 w-full max-w-[540px] min-w-0 space-y-5">
        <div className="crystal-panel relative overflow-hidden rounded-[28px] p-5 sm:rounded-[32px] sm:p-8">
          <Sparkles className="pointer-events-none absolute top-4 right-14 h-5 w-5 text-white/75" />

          {/* Brand Header & Sign In / Register Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/60 pb-5">
            <div className="flex items-center gap-3">
              <Google1Logo size="lg" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-xl font-extrabold text-[#241242]">
                    {isChildMode ? 'Control+ Child App' : 'Control+'}
                  </h1>
                  <span className="crystal-btn-emerald inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                    FREE
                  </span>
                </div>
                <p className="text-xs font-medium text-[#5a3a8a]">
                  {isChildMode
                    ? 'Sign in with your registered Parent account'
                    : 'Free Family Safety Console · Up to 500 Child Profiles'}
                </p>
              </div>
            </div>

            {!isChildMode && (
              <div className="crystal-track flex shrink-0 rounded-2xl p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchTab('signin')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    authTab === 'signin'
                      ? 'crystal-btn-primary'
                      : 'text-[#52357d] hover:text-[#241242]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchTab('register')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    authTab === 'register'
                      ? 'crystal-btn-primary'
                      : 'text-[#52357d] hover:text-[#241242]'
                  }`}
                >
                  Register
                </button>
              </div>
            )}
          </div>

          {/* Auth Method Selector: Google | Email & Password | Phone OTP */}
          <div className="crystal-track mt-4 grid grid-cols-3 gap-1 rounded-2xl p-1">
            <button
              type="button"
              onClick={() => handleSwitchMethod('google')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold transition ${
                authMethod === 'google'
                  ? 'crystal-btn-primary'
                  : 'text-[#52357d] hover:text-[#241242]'
              }`}
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMethod('email')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold transition ${
                authMethod === 'email'
                  ? 'crystal-btn-primary'
                  : 'text-[#52357d] hover:text-[#241242]'
              }`}
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>Email</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMethod('phone')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold transition ${
                authMethod === 'phone'
                  ? 'crystal-btn-primary'
                  : 'text-[#52357d] hover:text-[#241242]'
              }`}
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>Phone OTP</span>
            </button>
          </div>

          {/* Error / Notice / Success Banner */}
          {(authNotice || error) && (
            <div className="crystal-chip-rose mt-4 space-y-2.5 rounded-2xl px-4 py-3 text-xs font-semibold">
              <p className="leading-relaxed">{error || authNotice}</p>
              {(popupBlockedOrClosed || isInIframe) && authMethod === 'google' && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {onGoogleSignInRedirect && popupBlockedOrClosed && (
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
                  {isInIframe && (
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#8c24d0]" />
                      Open in New Tab
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {successInfo && (
            <div className="crystal-chip-emerald mt-4 rounded-2xl px-4 py-3 text-xs font-semibold leading-relaxed">
              {successInfo}
            </div>
          )}

          {/* METHOD 1: GOOGLE SIGN-IN / REGISTER */}
          {authMethod === 'google' && (
            <div className="mt-4 space-y-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#241242]">
                  {isChildMode
                    ? 'Connect Child Device with Google'
                    : authTab === 'signin'
                      ? 'Sign In with Google'
                      : 'Create Free Family Account with Google'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#52357d]">
                  {isChildMode
                    ? 'Sign in with your Parent Google account so GPS, Screen Time, and SOS sync to Cloud Firestore.'
                    : 'Works publicly with any Google email address worldwide. Instant Cloud Firestore sync.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="google-login-hint"
                  className="mb-1.5 block text-xs font-bold text-[#3f2269]"
                >
                  Google Email Address{' '}
                  <span className="font-medium text-[#7553a8]">(optional prefill)</span>
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                  <input
                    id="google-login-hint"
                    type="email"
                    value={gmailHint}
                    onChange={(e) => setGmailHint(e.target.value)}
                    placeholder="parent@gmail.com"
                    autoComplete="email"
                    className="crystal-input h-11 w-full rounded-xl pl-10 pr-3 text-sm"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGoogleConnect()}
                className="crystal-btn-ice flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl px-5 text-sm font-extrabold text-[#241242] disabled:opacity-60"
              >
                <GoogleGLogo />
                <span>
                  {submitting === 'google-main'
                    ? 'Connecting Google Account...'
                    : isChildMode
                      ? 'Sign in with Google (Child Phone)'
                      : authTab === 'register'
                        ? 'Register with Google'
                        : 'Sign in with Google'}
                </span>
              </button>

              {onGoogleSignInCloudOnly && !isChildMode && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDriveConnect()}
                  className="crystal-btn-ice flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold text-[#3f2269] disabled:opacity-60"
                >
                  <HardDrive className="h-4 w-4 text-[#8c24d0]" />
                  <span>
                    {submitting === 'google-drive'
                      ? 'Connecting Google Account & Drive...'
                      : 'Sign in + Connect Google Drive Backup (Optional)'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* METHOD 2: EMAIL & PASSWORD (REGISTER-FIRST ON SERVER, NO EMAIL VERIFICATION LINK) */}
          {authMethod === 'email' && (
            <form onSubmit={handleEmailSubmit} noValidate className="mt-4 space-y-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#241242]">
                  {isChildMode
                    ? 'Sign In Child Phone with Parent Email'
                    : authTab === 'register'
                      ? 'Register Free Parent Account'
                      : 'Sign In with Email & Password'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#52357d]">
                  {isChildMode
                    ? 'Use the exact Email/Mobile and Password you registered in the Parent Console.'
                    : authTab === 'register'
                      ? 'Creates your private server account immediately using password authentication (no email OTP/link verification is sent).'
                      : 'Enter your registered email address or mobile number along with your password.'}
                </p>
              </div>

              {authTab === 'register' ? (
                <>
                  <div>
                    <label htmlFor="reg-name" className="mb-1 block text-xs font-bold text-[#3f2269]">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Parent Full Name"
                        autoComplete="name"
                        className="crystal-input h-10 w-full rounded-xl pl-10 pr-3 text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="mb-1 block text-xs font-bold text-[#3f2269]">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="name@example.com"
                        autoComplete="email"
                        className="crystal-input h-10 w-full rounded-xl pl-10 pr-3 text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <InternationalPhoneInput
                    id="reg-phone"
                    label="Mobile Number (Saved to Profile & OTP)"
                    countryIso={countryIso}
                    nationalNumber={phoneDigits}
                    onCountryChange={setCountryIso}
                    onNumberChange={setPhoneDigits}
                    required
                    showValidation={phoneTouched}
                  />
                </>
              ) : (
                <div>
                  <label htmlFor="login-identifier" className="mb-1 block text-xs font-bold text-[#3f2269]">
                    Registered Email or Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="name@example.com or 9811022001"
                      autoComplete="username"
                      className="crystal-input h-10 w-full rounded-xl pl-10 pr-3 text-xs font-semibold"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="mb-1 block text-xs font-bold text-[#3f2269]">
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Minimum 6 characters"
                    autoComplete={authTab === 'register' ? 'new-password' : 'current-password'}
                    className="crystal-input h-10 w-full rounded-xl pl-10 pr-10 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-2 rounded-lg p-1 text-[#5a3a8a] hover:text-[#241242]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="crystal-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-xs font-extrabold disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {submitting === 'email-register'
                    ? 'Creating Free Server Account...'
                    : submitting === 'email-login'
                      ? 'Verifying Credentials...'
                      : authTab === 'register'
                        ? 'Create Free Account (200+ Profiles)'
                        : 'Sign In to Control+'}
                </span>
              </button>

              <p className="text-center text-[11px] text-[#5a3a8a]">
                {authTab === 'signin' ? (
                  <>
                    Not registered yet?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('register')}
                      className="font-bold text-[#8c24d0] underline"
                    >
                      Register first
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('signin')}
                      className="font-bold text-[#8c24d0] underline"
                    >
                      Sign in here
                    </button>
                  </>
                )}
              </p>
            </form>
          )}

          {/* METHOD 3: CARRIER SMS PHONE NUMBER + OTP (REQUIRES CONFIGURED FIREBASE PHONE AUTH OR TWILIO) */}
          {authMethod === 'phone' && (
            <div className="mt-4 space-y-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#241242]">
                  {isChildMode
                    ? 'Sign In Child Phone with Mobile SMS OTP'
                    : authTab === 'register'
                      ? 'Register with Mobile Number & SMS OTP'
                      : 'Sign In with Mobile SMS OTP'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#52357d]">
                  {isChildMode
                    ? 'Enter your registered Parent mobile number to receive a live SMS OTP (requires Firebase Phone Auth or Twilio enabled).'
                    : authTab === 'register'
                      ? 'Sends a live 6-digit SMS code via Firebase Phone Auth or Twilio (must be enabled on the project; no fake OTPs are generated).'
                      : 'Only registered mobile numbers can request an SMS passcode. Requires live Firebase Phone Auth or Twilio SMS.'}
                </p>
              </div>

              {!otpChallenge ? (
                <form onSubmit={handleSendPhoneOtp} noValidate className="space-y-3">
                  {authTab === 'register' && (
                    <>
                      <div>
                        <label htmlFor="otp-reg-name" className="mb-1 block text-xs font-bold text-[#3f2269]">
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                          <input
                            id="otp-reg-name"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Parent Full Name"
                            className="crystal-input h-10 w-full rounded-xl pl-10 pr-3 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="otp-reg-email" className="mb-1 block text-xs font-bold text-[#3f2269]">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                          <input
                            id="otp-reg-email"
                            type="email"
                            required
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="name@example.com"
                            className="crystal-input h-10 w-full rounded-xl pl-10 pr-3 text-xs font-semibold"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <InternationalPhoneInput
                    id="otp-phone-input"
                    label="Mobile Number"
                    countryIso={countryIso}
                    nationalNumber={phoneDigits}
                    onCountryChange={setCountryIso}
                    onNumberChange={setPhoneDigits}
                    required
                    showValidation={phoneTouched}
                  />

                  {authTab === 'register' && (
                    <div>
                      <label htmlFor="otp-reg-pass" className="mb-1 block text-xs font-bold text-[#3f2269]">
                        Account Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                        <input
                          id="otp-reg-pass"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="crystal-input h-10 w-full rounded-xl pl-10 pr-10 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-2.5 top-2 rounded-lg p-1 text-[#5a3a8a] hover:text-[#241242]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="crystal-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-xs font-extrabold disabled:opacity-60"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>
                      {submitting === 'phone-send'
                        ? 'Sending SMS Verification Code...'
                        : authTab === 'register'
                          ? 'Verify Details & Send SMS OTP'
                          : 'Send SMS Verification Code'}
                    </span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} noValidate className="space-y-3">
                  <div className="crystal-tile flex items-center justify-between gap-2 rounded-2xl p-3.5 text-xs text-[#3f2269]">
                    <span className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 shrink-0 text-[#8c24d0]" />
                      <span>
                        SMS sent to <strong className="font-mono-num text-[#241242]">{otpChallenge.formatted}</strong>
                      </span>
                    </span>
                    <span className="crystal-chip-emerald rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase">
                      SMS Live
                    </span>
                  </div>
                  <div>
                    <label htmlFor="sms-otp-code" className="mb-1 block text-xs font-bold text-[#3f2269]">
                      Enter 6-Digit SMS Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="sms-otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="one-time-code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit SMS code"
                      className="crystal-input font-mono-num h-11 w-full rounded-xl px-4 text-center text-base font-extrabold tracking-[0.35em]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setOtpChallenge(null);
                        setOtpCode('');
                        resetMessages();
                      }}
                      className="crystal-btn-ice h-11 rounded-2xl px-3.5 text-xs font-bold"
                    >
                      Change Number
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void dispatchOtpChallenge()}
                      className="crystal-btn-ice h-11 rounded-2xl px-3.5 text-xs font-bold text-[#7c1bd0]"
                    >
                      Resend SMS
                    </button>
                    <button
                      type="submit"
                      disabled={isBusy || otpCode.length !== 6}
                      className="crystal-btn-primary flex h-11 min-w-[160px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{submitting === 'phone-verify' ? 'Verifying SMS...' : 'Verify SMS & Continue'}</span>
                    </button>
                  </div>
                </form>
              )}

              <p className="text-center text-[11px] text-[#5a3a8a]">
                {authTab === 'signin' ? (
                  <>
                    Phone number not registered?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('register')}
                      className="font-bold text-[#8c24d0] underline"
                    >
                      Register first
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('signin')}
                      className="font-bold text-[#8c24d0] underline"
                    >
                      Sign in with SMS OTP
                    </button>
                  </>
                )}
              </p>
            </div>
          )}

          {/* Mount container for Firebase Invisible RecaptchaVerifier */}
          <div id="recaptcha-container" className="hidden" />

          {/* Clean English Value Highlights */}
          <div className="mt-5 space-y-2.5">
            <div className="crystal-tile flex items-start gap-3 rounded-2xl p-3">
              <div className="crystal-btn-amber flex h-7 w-7 shrink-0 items-center justify-center rounded-xl">
                <Plus className="h-4 w-4" />
              </div>
              <div className="text-xs leading-relaxed text-[#3f2269]">
                <strong className="text-[#241242]">100% Free Forever · Up to 500 Child Profiles:</strong>{' '}
                Full access to Live GPS, Calls &amp; SMS logs, Screen Mirror, OwnDroid locks, and Acutis DNS with zero paywalls.
              </div>
            </div>
            <div className="crystal-tile flex items-start gap-3 rounded-2xl p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs leading-relaxed text-[#3f2269]">
                <strong className="text-[#241242]">Multi-Mode Secure Sign-In:</strong> Works for any Google account globally, or register your private server account for Email &amp; Password or Mobile SMS OTP login.
              </div>
            </div>
            <div className="crystal-tile flex items-start gap-3 rounded-2xl p-3">
              <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-[#8c24d0]" />
              <div className="text-xs leading-relaxed text-[#3f2269]">
                <strong className="text-[#241242]">Private Cloud &amp; SQLite Vault:</strong> Per-account isolation ensures only your own registered child profiles and encrypted audit archives appear in your console.
              </div>
            </div>
          </div>
        </div>

        <div className="crystal-hero rounded-[28px] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="crystal-btn-emerald inline-flex items-center rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
              FREE
            </span>
            <button
              type="button"
              onClick={onSwitchRoleMode}
              aria-label="Open Child Phone App"
              className="crystal-btn-amber flex h-8 w-8 items-center justify-center rounded-xl"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="crystal-hero-inner-bar rounded-2xl p-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <MonitorPlay className="h-4 w-4" />
                Parent Control Console
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-fuchsia-50">
                Monitor 200+ child phones: OwnDroid locks, Acutis DNS VPN, CST limits, live GPS, calls, and backups.
              </p>
            </div>
            <div className="crystal-hero-inner-bar rounded-2xl p-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Smartphone className="h-4 w-4" />
                Child App (/?mode=child)
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-fuchsia-50">
                Link any child smartphone with PIN <strong>2468</strong> anti-uninstall guard, Emergency SOS, and Study Timer.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchRoleMode}
            className="crystal-btn-hero-white mt-3.5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold"
          >
            <Smartphone className="h-4 w-4 text-[#8c24d0]" />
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
