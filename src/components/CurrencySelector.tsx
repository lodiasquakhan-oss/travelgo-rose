import React from 'react';
import { CURRENCY_LIST } from '../lib/currency.ts';
import type { CurrencyCode } from '../types/travel.ts';

interface CurrencySelectorProps {
  currency: CurrencyCode;
  onChange: (currency: CurrencyCode) => void;
  compact?: boolean;
}

export const CurrencySelector: React.FC<CurrencySelectorProps> = ({
  currency,
  onChange,
  compact = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2">
      {!compact && (
        <label
          htmlFor="currency-select"
          className="text-xs font-medium text-[#7A3B5B] whitespace-nowrap"
        >
          Currency
        </label>
      )}
      <select
        id="currency-select"
        aria-label="Select display and booking currency"
        value={currency}
        onChange={(e) => onChange(e.target.value as CurrencyCode)}
        className="h-9 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs font-semibold text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777] cursor-pointer"
      >
        {CURRENCY_LIST.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} ({c.symbol}) — {c.name}
          </option>
        ))}
      </select>
    </div>
  );
};
