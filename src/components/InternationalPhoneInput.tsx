import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  COUNTRY_PHONE_RULES,
  validateInternationalPhone,
} from '../shared/safetyRules';

interface InternationalPhoneInputProps {
  id?: string;
  label?: string;
  countryIso: string;
  nationalNumber: string;
  onCountryChange: (iso: string) => void;
  onNumberChange: (digitsOnly: string) => void;
  required?: boolean;
  showValidation?: boolean;
  compact?: boolean;
}

export const InternationalPhoneInput: React.FC<InternationalPhoneInputProps> = ({
  id = 'intl-phone-input',
  label = 'Mobile Number',
  countryIso,
  nationalNumber,
  onCountryChange,
  onNumberChange,
  required = true,
  showValidation = false,
  compact = false,
}) => {
  const [touched, setTouched] = useState(false);

  const selectedRule = useMemo(
    () => COUNTRY_PHONE_RULES.find((r) => r.iso === countryIso) || COUNTRY_PHONE_RULES[0],
    [countryIso]
  );

  const validation = useMemo(
    () => validateInternationalPhone(nationalNumber, countryIso),
    [nationalNumber, countryIso]
  );

  const shouldShowFeedback = (touched || showValidation) && (required || nationalNumber.length > 0);
  const maxLen = selectedRule.maxDigits;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // If user pasted "+91 9811022001" or similar, auto-detect country dial code if it matches
    if (raw.trim().startsWith('+')) {
      const compactVal = raw.replace(/[\s()-]/g, '');
      const matched = [...COUNTRY_PHONE_RULES]
        .filter((r) => r.dialCode !== '+')
        .sort((a, b) => b.dialCode.length - a.dialCode.length)
        .find((r) => compactVal.startsWith(r.dialCode));
      if (matched) {
        onCountryChange(matched.iso);
        const rest = compactVal.slice(matched.dialCode.length).replace(/\D/g, '').slice(0, matched.maxDigits);
        onNumberChange(rest);
        setTouched(true);
        return;
      }
    }
    // Strictly allow digits ONLY (rejects letters like ABCD, commas, spaces, symbols)
    const digitsOnly = raw.replace(/\D/g, '').slice(0, maxLen);
    onNumberChange(digitsOnly);
  };

  return (
    <div className="min-w-0">
      {label && (
        <label htmlFor={id} className="mb-1 block text-xs font-bold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <div className="flex min-w-0 items-stretch gap-1.5">
        <select
          aria-label="Country calling code"
          value={selectedRule.iso}
          onChange={(e) => {
            onCountryChange(e.target.value);
            setTouched(true);
          }}
          className={`crystal-btn-ice shrink-0 rounded-xl px-2 font-mono-num text-xs font-bold ${
            compact ? 'h-10 max-w-[104px]' : 'h-10 max-w-[116px]'
          }`}
        >
          {COUNTRY_PHONE_RULES.map((rule) => (
            <option key={rule.iso} value={rule.iso}>
              {rule.iso === 'INTL' ? '+ Intl' : `${rule.iso} ${rule.dialCode}`}
            </option>
          ))}
        </select>

        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required={required}
            value={nationalNumber}
            maxLength={maxLen + 5}
            onChange={handleInputChange}
            onBlur={() => setTouched(true)}
            placeholder={
              selectedRule.iso === 'IN'
                ? '10-digit mobile (98...)'
                : `${selectedRule.minDigits}-digit number`
            }
            aria-invalid={shouldShowFeedback && !validation.valid}
            className={`crystal-input font-mono-num h-10 w-full min-w-0 rounded-xl pl-3 pr-8 text-xs font-semibold ${
              shouldShowFeedback && !validation.valid
                ? 'border-rose-400 focus:border-rose-500'
                : shouldShowFeedback && validation.valid
                  ? 'border-emerald-400'
                  : ''
            }`}
          />
          {nationalNumber.length > 0 && (
            <span className="pointer-events-none absolute right-2.5 top-2.5">
              {validation.valid ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-500" />
              )}
            </span>
          )}
        </div>
      </div>

      <div className="mt-1 min-h-[16px] text-[10px] leading-snug">
        {shouldShowFeedback && !validation.valid ? (
          <span className="font-semibold text-rose-600">{validation.error}</span>
        ) : validation.valid ? (
          <span className="font-mono-num font-semibold text-emerald-700">
            Verified: {validation.formatted}
          </span>
        ) : (
          <span className="text-slate-500">
            {selectedRule.name} ({selectedRule.dialCode}): {selectedRule.hint}
          </span>
        )}
      </div>
    </div>
  );
};
