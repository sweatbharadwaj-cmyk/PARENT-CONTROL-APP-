import React, { useState } from 'react';
import { Check, Cloud, Copy, ExternalLink, Plus, ShieldCheck, Smartphone, X } from 'lucide-react';
import type { FleetDevice } from '../shared/types';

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
  const [phone, setPhone] = useState('');
  const [deviceModel, setDeviceModel] = useState('Android Smartphone');
  const [groupCode, setGroupCode] = useState('GRP-FAM101');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdDevice, setCreatedDevice] = useState<FleetDevice | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const childAppUrl = `${window.location.origin}/?mode=child`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const dev = await onPairDevice({
        code: groupCode,
        childName: childName.trim() || 'Child Device',
        phone: phone.trim(),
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="crystal-panel w-full max-w-lg rounded-[28px] p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="airdroid-badge-emerald flex h-10 w-10 items-center justify-center rounded-2xl">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Add Child to Your Google Account
              </h3>
              <p className="text-[11px] text-slate-500">
                Linked directly to <strong className="text-blue-600">{parentEmail}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add child modal"
            className="crystal-btn-ice flex h-8 w-8 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!createdDevice ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="crystal-chip-sky flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs">
              <Cloud className="h-4 w-4 shrink-0 text-blue-600" />
              <span className="leading-snug text-slate-700">
                Saved to <strong>Google Cloud Firestore</strong> under{' '}
                <strong className="break-all">{parentEmail}</strong>. Sign in with this same email
                on the child&apos;s phone to connect automatically.
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Child Full Name</label>
              <input
                type="text"
                required
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Child Mobile Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Phone Model
                </label>
                <input
                  type="text"
                  value={deviceModel}
                  onChange={(e) => setDeviceModel(e.target.value)}
                  className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                />
              </div>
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
              <Plus className="h-4 w-4" />
              {busy ? 'Saving to Google Cloud...' : 'Add Child & Sync to Google Account'}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="crystal-chip-emerald flex items-center gap-3 rounded-2xl p-3.5">
              <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {createdDevice.childName} ({createdDevice.id}) Linked!
                </div>
                <div className="text-xs text-emerald-800">
                  Gmail: <strong>{parentEmail}</strong> · Parent Admin PIN: <strong>2468</strong>
                </div>
              </div>
            </div>

            <div className="crystal-tile rounded-2xl p-3.5">
              <div className="text-xs font-extrabold text-slate-900">
                Open Child App &amp; Sign In with the Same Gmail
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                On the child&apos;s phone, open the link below and sign in with{' '}
                <strong>{parentEmail}</strong> — {createdDevice.childName} will appear automatically!
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={childAppUrl}
                  aria-label="Standalone child app URL"
                  className="crystal-input font-mono-num h-9 flex-1 rounded-xl px-2.5 text-[11px]"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold"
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

            <div className="grid grid-cols-2 gap-2.5">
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
                  setPhone('');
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
