import type { ProviderProfileData, VerticalId } from '../data/sahaayfixData';

export type RentalUnit = 'hour' | 'day' | 'acre';

export interface RentalRates {
  hour: number;
  day: number;
  acre: number;
  operatorFeePerUnit: Record<RentalUnit, number>;
  operatorLabel: string;
}

export const TIME_SLOTS = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
] as const;

export function getBookingTypeForVertical(vertical: VerticalId): 'service' | 'rental' {
  return vertical === 'home' ? 'service' : 'rental';
}

function roundTo10(n: number): number {
  return Math.max(50, Math.round(n / 10) * 10);
}

/**
 * Derive realistic per-hour, per-day, and per-acre pricing plus operator/driver
 * fee from a provider's base listed rate and unit.
 */
export function getRentalRatesForProvider(provider: ProviderProfileData | null, baseHint = 800): RentalRates {
  const base = provider?.price || baseHint;
  const unit = provider?.priceUnit || '/hr';
  const vertical = provider?.vertical || 'agriculture';

  let hour: number;
  let day: number;
  let acre: number;

  if (unit === '/day') {
    day = roundTo10(base);
    hour = roundTo10(day / 6);
    acre = roundTo10(day * 0.65);
  } else if (unit === '/acre') {
    acre = roundTo10(base);
    hour = roundTo10(acre * 0.6);
    day = roundTo10(acre * 3.2);
  } else if (unit === '/trip') {
    hour = roundTo10(base * 0.6);
    day = roundTo10(base * 3.5);
    acre = roundTo10(base * 1.4);
  } else {
    hour = roundTo10(base);
    day = roundTo10(hour * 6);
    acre = roundTo10(hour * 1.8);
  }

  const operatorLabel = vertical === 'vehicles' ? 'driver' : 'operator';
  const operatorOption = provider?.operatorOption || 'optional';
  let opHour = vertical === 'construction' ? 200 : vertical === 'vehicles' ? 120 : 150;
  let opDay = opHour * 5;
  let opAcre = Math.round(opHour * 1.5);

  if (operatorOption === 'included' || operatorOption === 'not_included') {
    opHour = 0;
    opDay = 0;
    opAcre = 0;
  } else if (typeof provider?.operatorFee === 'number' && provider.operatorFee >= 0) {
    const customFee = Math.round(provider.operatorFee);
    if (unit === '/day') {
      opDay = customFee;
      opHour = Math.round(customFee / 5);
      opAcre = Math.round(customFee * 0.45);
    } else if (unit === '/acre') {
      opAcre = customFee;
      opHour = Math.round(customFee / 1.5);
      opDay = Math.round(customFee * 3);
    } else {
      opHour = customFee;
      opDay = customFee * 5;
      opAcre = Math.round(customFee * 1.5);
    }
  }

  return {
    hour,
    day,
    acre,
    operatorFeePerUnit: {
      hour: opHour,
      day: opDay,
      acre: opAcre,
    },
    operatorLabel,
  };
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultRentalUnit(provider: ProviderProfileData | null): RentalUnit {
  if (!provider) return 'hour';
  if (provider.priceUnit === '/day') return 'day';
  if (provider.priceUnit === '/acre') return 'acre';
  return 'hour';
}
