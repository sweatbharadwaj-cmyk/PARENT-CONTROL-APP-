import React, { useState } from 'react';
import { Delete, Equal } from 'lucide-react';

interface StealthCalculatorDisguiseProps {
  expectedPin?: string;
  onUnlockSecretAdmin: () => void;
  justHiddenBanner?: boolean;
  onDismissBanner?: () => void;
}

/**
 * 3D / 8D Transparent Crystal Calculator Disguise Screen:
 * When "Hide App (Stealth Mode)" is enabled on the child device, Google 1
 * disappears behind a genuine, working light-crystal Calculator with zero dark/black pills.
 * Entering the Parent PIN (default: 2468) and pressing "=" unlocks Parent Admin.
 */
export const StealthCalculatorDisguise: React.FC<StealthCalculatorDisguiseProps> = ({
  expectedPin = '2468',
  onUnlockSecretAdmin,
  justHiddenBanner = false,
  onDismissBanner,
}) => {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<'+' | '-' | '×' | '÷' | null>(null);
  const [resetOnNextDigit, setResetOnNextDigit] = useState(false);

  const compute = (a: number, b: number, op: '+' | '-' | '×' | '÷'): number => {
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    if (op === '×') return a * b;
    if (op === '÷') return b === 0 ? 0 : a / b;
    return b;
  };

  const formatNum = (val: number): string => {
    if (!Number.isFinite(val)) return '0';
    const rounded = Math.round(val * 1_000_000_000) / 1_000_000_000;
    return String(rounded).slice(0, 12);
  };

  const handleDigit = (digit: string) => {
    if (resetOnNextDigit) {
      setDisplay(digit === '.' ? '0.' : digit);
      setResetOnNextDigit(false);
      return;
    }
    if (digit === '.') {
      if (display.includes('.')) return;
      setDisplay(`${display}.`);
      return;
    }
    if (display === '0') {
      setDisplay(digit);
    } else if (display.length < 12) {
      setDisplay(`${display}${digit}`);
    }
  };

  const handleClear = () => {
    setDisplay('0');
    setExpression('');
    setStoredValue(null);
    setPendingOp(null);
    setResetOnNextDigit(false);
  };

  const handleBackspace = () => {
    if (resetOnNextDigit) {
      setDisplay('0');
      setResetOnNextDigit(false);
      return;
    }
    setDisplay(display.length > 1 ? display.slice(0, -1) : '0');
  };

  const handlePercent = () => {
    const val = Number(display);
    if (!Number.isFinite(val)) return;
    setDisplay(formatNum(val / 100));
  };

  const handleToggleSign = () => {
    if (display === '0') return;
    setDisplay(display.startsWith('-') ? display.slice(1) : `-${display}`);
  };

  const handleOperator = (op: '+' | '-' | '×' | '÷') => {
    const current = Number(display);
    if (storedValue !== null && pendingOp && !resetOnNextDigit) {
      const next = compute(storedValue, current, pendingOp);
      setStoredValue(next);
      setDisplay(formatNum(next));
      setExpression(`${formatNum(next)} ${op}`);
    } else {
      setStoredValue(current);
      setExpression(`${display} ${op}`);
    }
    setPendingOp(op);
    setResetOnNextDigit(true);
  };

  const handleEquals = () => {
    // Secret Parent Admin Vault Trigger: entering Parent PIN (default 2468) + "=" opens hidden Child Admin
    const cleanInput = display.trim();
    if (!pendingOp && storedValue === null && cleanInput === expectedPin.trim()) {
      setDisplay('0');
      setExpression('');
      onUnlockSecretAdmin();
      return;
    }

    if (storedValue !== null && pendingOp) {
      const current = Number(display);
      const result = compute(storedValue, current, pendingOp);
      setExpression(`${formatNum(storedValue)} ${pendingOp} ${display} =`);
      setDisplay(formatNum(result));
      setStoredValue(null);
      setPendingOp(null);
      setResetOnNextDigit(true);
    }
  };

  const buttonBase =
    'flex h-14 items-center justify-center rounded-full text-lg font-extrabold select-none sm:h-16';

  return (
    <div className="min-h-screen overflow-x-hidden px-3.5 py-6 text-[#241242] sm:px-5 sm:py-10">
      <div className="mx-auto w-full max-w-[390px] space-y-4">
        {justHiddenBanner && (
          <div className="crystal-chip-emerald flex items-start justify-between gap-2.5 rounded-2xl px-3.5 py-3 text-[11px]">
            <div className="leading-relaxed">
              <span className="font-extrabold text-amber-200">Stealth Mode Active:</span> App icon
              is hidden behind this Crystal Calculator. Enter PIN{' '}
              <span className="crystal-pill font-mono-num mx-0.5 inline-flex items-center rounded-lg px-1.5 py-0.5 font-extrabold text-[#8c24d0]">
                {expectedPin} =
              </span>{' '}
              anytime to reopen Parent Admin.
            </div>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                className="crystal-btn-emerald shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-extrabold"
              >
                OK
              </button>
            )}
          </div>
        )}

        {/* 3D/8D Frosted Crystal Calculator Shell */}
        <section
          aria-label="Calculator"
          className="crystal-phone-shell rounded-[34px] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between px-1 pb-2.5 text-xs font-extrabold text-[#52357d]">
            <span>Calculator</span>
            <span className="luxe-gold-ring-thin rounded-full">
              <span className="crystal-pill font-mono-num inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold text-[#8c24d0]">
                Standard
              </span>
            </span>
          </div>

          {/* Dark-Radial / Frosted Readout Display */}
          <div className="luxe-radial-well mb-4 rounded-2xl px-4 py-4 text-right">
            <div className="font-mono-num min-h-[18px] truncate text-xs font-semibold text-amber-200">
              {expression || '\u00A0'}
            </div>
            <div className="font-mono-num mt-1 truncate text-4xl font-extrabold tracking-tight text-white">
              {display}
            </div>
          </div>

          {/* 3D Crystal Number & Operator Pills */}
          <div className="grid grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={handleClear}
              className={`${buttonBase} crystal-btn-rose text-base`}
            >
              AC
            </button>
            <button
              type="button"
              onClick={handleToggleSign}
              className={`${buttonBase} crystal-btn-ice text-base text-[#3b2069]`}
            >
              +/-
            </button>
            <button
              type="button"
              onClick={handlePercent}
              className={`${buttonBase} crystal-btn-ice text-base text-[#3b2069]`}
            >
              %
            </button>
            <button
              type="button"
              onClick={() => handleOperator('÷')}
              className={`${buttonBase} ${
                pendingOp === '÷' ? 'crystal-btn-primary' : 'crystal-btn-amber'
              }`}
            >
              ÷
            </button>

            {['7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className={`${buttonBase} crystal-tile font-mono-num text-[#241242]`}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('×')}
              className={`${buttonBase} ${
                pendingOp === '×' ? 'crystal-btn-primary' : 'crystal-btn-amber'
              }`}
            >
              ×
            </button>

            {['4', '5', '6'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className={`${buttonBase} crystal-tile font-mono-num text-[#241242]`}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('-')}
              className={`${buttonBase} ${
                pendingOp === '-' ? 'crystal-btn-primary' : 'crystal-btn-amber'
              }`}
            >
              −
            </button>

            {['1', '2', '3'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className={`${buttonBase} crystal-tile font-mono-num text-[#241242]`}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('+')}
              className={`${buttonBase} ${
                pendingOp === '+' ? 'crystal-btn-primary' : 'crystal-btn-amber'
              }`}
            >
              +
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className={`${buttonBase} crystal-tile font-mono-num text-[#241242]`}
            >
              0
            </button>
            <button
              type="button"
              onClick={() => handleDigit('.')}
              className={`${buttonBase} crystal-tile font-mono-num text-[#241242]`}
            >
              .
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace"
              className={`${buttonBase} crystal-btn-ice text-[#3b2069]`}
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleEquals}
              aria-label="Equals"
              className={`${buttonBase} crystal-btn-primary`}
            >
              <Equal className="h-5 w-5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
