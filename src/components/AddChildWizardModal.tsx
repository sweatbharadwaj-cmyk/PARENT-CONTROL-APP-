import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Plus, ShieldCheck, Smartphone, X } from 'lucide-react';
import type { FleetDevice } from '../shared/types';

interface AddChildWizardModalProps {
  isOpen: boolean;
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
  onClose,
  onPairDevice,
  onOpenStandaloneChild,
}) => {
  const [childName, setChildName] = useState('');
  const [phone, setPhone] = useState('+91 98118 44012');
  const [deviceModel, setDeviceModel] = useState('Redmi Note 13 Pro');
  const [groupCode, setGroupCode] = useState('GRP-FAM101');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdDevice, setCreatedDevice] = useState<FleetDevice | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const childAppUrl = `${window.location.origin}/?mode=child${
    createdDevice ? `&code=${createdDevice.pairingCode}` : '&code=GRP-FAM101'
  }`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const dev = await onPairDevice({
        code: groupCode,
        childName: childName.trim() || 'New Child',
        phone,
        deviceModel,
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
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/30 p-4 backdrop-blur-sm">
      <div className="crystal-panel w-full max-w-lg rounded-3xl p-6">
        <div className="flex items-center justify-between border-b border-sky-200/70 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="crystal-btn-emerald flex h-9 w-9 items-center justify-center rounded-xl">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Add Child &amp; Separate Child App Setup
              </h3>
              <p className="text-[11px] text-slate-500">
                Parent App &amp; Child App run separately — link each child&apos;s Android phone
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Child Full Name
              </label>
              <input
                type="text"
                required
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="e.g. Kabir Malhotra"
                className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Child Mobile Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Android Phone Model
                </label>
                <input
                  type="text"
                  value={deviceModel}
                  onChange={(e) => setDeviceModel(e.target.value)}
                  className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Family / Group Code
              </label>
              <select
                value={groupCode}
                onChange={(e) => setGroupCode(e.target.value)}
                className="crystal-btn-ice h-10 w-full rounded-xl px-3 text-xs font-semibold"
              >
                <option value="GRP-FAM101">Family Core (GRP-FAM101)</option>
                <option value="GRP-BUS204">School Bus Alpha (GRP-BUS204)</option>
                <option value="GRP-GRD902">Grade 9 Section B (GRP-GRD902)</option>
                <option value="GRP-SPT308">After-School Sports (GRP-SPT308)</option>
              </select>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="crystal-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              {busy ? 'Generating Pairing Code...' : 'Create Child Profile & Get Child App Link'}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="crystal-chip-emerald flex items-center gap-3 rounded-2xl p-3.5">
              <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-700" />
              <div>
                <div className="text-xs font-bold text-emerald-950">
                  {createdDevice.childName} ({createdDevice.id}) Added!
                </div>
                <div className="font-mono-num text-xs text-emerald-800">
                  6-Digit Pairing OTP: <strong>{createdDevice.pairingCode}</strong> · Parent Admin PIN:{' '}
                  <strong>2468</strong>
                </div>
              </div>
            </div>

            <div className="crystal-tile rounded-2xl p-3.5">
              <div className="text-xs font-bold text-slate-900">
                Install / Open Separate Child App on Child&apos;s Phone
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Open this URL on the child&apos;s Android phone (or install as PWA / build the native Kotlin app in /child-android).
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={childAppUrl}
                  aria-label="Standalone child app URL"
                  className="font-mono-num h-9 flex-1 rounded-xl border border-sky-200 bg-white px-2.5 text-[11px] text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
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
                className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Child App Now
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatedDevice(null);
                  setChildName('');
                  onClose();
                }}
                className="crystal-btn-primary inline-flex h-10 items-center justify-center rounded-xl text-xs font-semibold"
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
