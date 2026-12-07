// src/lib/settings.js
import { supabase } from '../supabaseClient';

export const DEFAULT_SETTINGS = {
  seller_registration_fee_enabled: false,
  seller_registration_fee_amount: 0,
  product_approval_required: true,
  store_commission_enabled: false,
  store_commission_rate: 0.05,
};

export async function fetchSettings() {
  const { data } = await supabase.from('platform_settings').select('key, value');
  const s = { ...DEFAULT_SETTINGS };
  (data || []).forEach((r) => {
    s[r.key] = r.value;
  });
  return s;
}

// Rate to stamp on a new order item (0 when commission is off)
export function currentCommissionRate(settings) {
  return settings.store_commission_enabled
    ? Number(settings.store_commission_rate || 0)
    : 0;
}