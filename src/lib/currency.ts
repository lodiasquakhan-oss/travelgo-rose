import type { CurrencyCode } from '../types/travel.ts';

export interface CurrencyConfig {
  code: CurrencyCode;
  name: string;
  symbol: string;
  locale: string;
  rateFromUsd: number;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    locale: 'en-IN',
    rateFromUsd: 84.5,
    decimals: 0,
  },
  USD: {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    locale: 'en-US',
    rateFromUsd: 1,
    decimals: 0,
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    locale: 'en-IE',
    rateFromUsd: 0.92,
    decimals: 0,
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    locale: 'en-GB',
    rateFromUsd: 0.79,
    decimals: 0,
  },
  JPY: {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    locale: 'ja-JP',
    rateFromUsd: 152,
    decimals: 0,
  },
  AED: {
    code: 'AED',
    name: 'UAE Dirham',
    symbol: 'AED',
    locale: 'en-AE',
    rateFromUsd: 3.67,
    decimals: 0,
  },
  SGD: {
    code: 'SGD',
    name: 'Singapore Dollar',
    symbol: 'S$',
    locale: 'en-SG',
    rateFromUsd: 1.34,
    decimals: 0,
  },
};

export const CURRENCY_LIST: CurrencyConfig[] = Object.values(CURRENCIES);

export function isSupportedCurrency(val: unknown): val is CurrencyCode {
  return typeof val === 'string' && val in CURRENCIES;
}

export function convertFromUsd(usdAmount: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  return Math.round(usdAmount * cfg.rateFromUsd);
}

export function formatAmountInCurrency(
  amount: number,
  currency: CurrencyCode
): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      maximumFractionDigits: cfg.decimals,
    }).format(amount);
  } catch {
    return `${cfg.symbol}${Math.round(amount).toLocaleString()}`;
  }
}

export function formatConvertedPrice(
  usdAmount: number,
  currency: CurrencyCode
): string {
  const converted = convertFromUsd(usdAmount, currency);
  return formatAmountInCurrency(converted, currency);
}
