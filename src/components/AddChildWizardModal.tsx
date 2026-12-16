import React, { useState } from 'react';
import { Check, Cloud, Copy, ExternalLink, Plus, ShieldCheck, Smartphone, X } from 'lucide-react';
import { validateInternationalPhone } from '../shared/safetyRules';
import type { FleetDevice } from '../shared/types';
import { InternationalPhoneInput } from './InternationalPhoneInput';

interface AddChildWizardModalProps {
  isOpen: boolean;
  parentEmail: string;
  onClose: () => void;
  onPairDevice: (payload: {
    code: string;
    childName: string;
    phone: string;
    deviceModel: string;
  }) => Promise<FleetDevice>;
  onOpenStandaloneChild: (deviceId: string) => void;
}

export const AddChildWizardModal: React.FC<AddChildWizardModalProps> = ({
  isOpen,
  parentEmail,
  onClose,
  onPairDevice,
  onOpenStandaloneChild,
}) => {
  const [childName, setChildName] = useState('');
  const [phoneCountryIso, setPhoneCountryIso] = useState('IN');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [deviceModel, setDeviceModel] = useState('');
  const [groupCode, setGroupCode] = useState('GRP-FAM101');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdDevice, setCreatedDevice] = useState<FleetDevice | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const childAppUrl = `${window.location.origin}/?mode=child`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');

    const cleanName = childName.trim();
    if (cleanName.length < 2) {
      setError('Please enter child full name (at least 2 characters).');
      return;
    }

    const phoneCheck = validateInternationalPhone(phoneDigits, phoneCountryIso);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please enter a valid international mobile number.');
      return;
    }

    setBusy(true);
    try {
      const dev = await onPairDevice({
        code: groupCode,
        childName: cleanName,
        phone: phoneCheck.formatted,
        deviceModel: deviceModel.trim() || 'Android Smartphone',
      });
      setCreatedDevice(dev);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add child device');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(childAppUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-sm sm:p-4">
      <div className="crystal-panel max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[28px] p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="airdroid-badge-emerald flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-base font-extrabold text-slate-900">
                Add Child to Your Google Account
              </h3>
              <p className="truncate text-[11px] text-slate-500">
                Linked directly to <strong className="text-blue-600">{parentEmail}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add child modal"
            className="crystal-btn-ice flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!createdDevice ? (
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
            <div className="crystal-chip-sky flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs">
              <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span className="min-w-0 leading-snug text-slate-700">
                Saved to <strong>Google Cloud Firestore</strong> under{' '}
                <strong className="break-all">{parentEmail}</strong>. Sign in with this same email
                on the child&apos;s phone to connect automatically.
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Child Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
              />
            </div>

            <InternationalPhoneInput
              id="add-child-mobile-input"
              label="Child Mobile Number"
              countryIso={phoneCountryIso}
              nationalNumber={phoneDigits}
              onCountryChange={setPhoneCountryIso}
              onNumberChange={setPhoneDigits}
              required
              showValidation={submitted}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Phone Model
                </label>
                <input
                  type="text"
                  value={deviceModel}
                  onChange={(e) => setDeviceModel(e.target.value)}
                  placeholder="e.g. Samsung Galaxy A15"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Family Group</label>
                <select
                  value={groupCode}
                  onChange={(e) => setGroupCode(e.target.value)}
                  className="crystal-btn-ice h-10 w-full rounded-xl px-3 text-xs font-bold"
                >
                  <option value="GRP-FAM101">Family Core (GRP-FAM101)</option>
                  <option value="GRP-SCH204">School &amp; Study (GRP-SCH204)</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="crystal-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold"
            >
              <Plus className="h-4 w-4 shrink-0" />
              {busy ? 'Saving to Google Cloud...' : 'Add Child & Sync to Google Account'}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="crystal-chip-emerald flex items-center gap-3 rounded-2xl p-3.5">
              <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-slate-900">
                  {createdDevice.childName} ({createdDevice.id}) Linked!
                </div>
                <div className="break-all text-xs text-emerald-800">
                  Mobile: <strong>{createdDevice.phone}</strong> · PIN: <strong>2468</strong>
                </div>
              </div>
            </div>

            <div className="crystal-tile rounded-2xl p-3.5">
              <div className="text-xs font-extrabold text-slate-900">
                Open Child App &amp; Sign In with the Same Gmail
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                On the child&apos;s phone, open the link below and sign in with{' '}
                <strong className="break-all">{parentEmail}</strong> — {createdDevice.childName}{' '}
                will appear automatically!
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <input
                  type="text"
                  readOnly
                  value={childAppUrl}
                  aria-label="Standalone child app URL"
                  className="crystal-input font-mono-num h-9 min-w-0 flex-1 rounded-xl px-2.5 text-[11px]"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="crystal-btn-ice inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  onOpenStandaloneChild(createdDevice.id);
                  onClose();
                }}
                className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Child App
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatedDevice(null);
                  setChildName('');
                  setPhoneDigits('');
                  setDeviceModel('');
                  setSubmitted(false);
                  onClose();
                }}
                className="crystal-btn-primary inline-flex h-10 items-center justify-center rounded-xl text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
