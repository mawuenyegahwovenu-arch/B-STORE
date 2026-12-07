const ADMIN_EMAIL = process.env.MONITOR_ALERT_EMAIL || 'mawuenyegahwovenu@gmail.com';
const ADMIN_PHONE = process.env.MONITOR_ALERT_PHONE || '+233597699623';

async function supabaseRequest(path, options = {}) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  return fetch(`${base.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
}

async function sendEmail(subject, message) {
  if (!process.env.BREVO_API_KEY) return;
  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { accept: 'application/json', 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'B STORE Monitor', email: ADMIN_EMAIL }, to: [{ email: ADMIN_EMAIL }], subject, textContent: message }),
  });
}

async function sendWhatsApp(message) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return;
  await fetch(`https://graph.facebook.com/v22.0/${phoneId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: ADMIN_PHONE.replace(/\D/g, ''), type: 'text', text: { body: message } }),
  });
}

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (secret && auth !== `Bearer ${secret}` && req.query?.secret !== secret) return res.status(401).json({ error: 'Unauthorized' });

  const checks = [];
  const siteUrl = process.env.SITE_URL || 'https://b-store1.vercel.app';
  try {
    const r = await fetch(siteUrl, { method: 'GET', signal: AbortSignal.timeout(12000) });
    checks.push({ name: 'website', ok: r.ok, detail: `Website returned HTTP ${r.status}` });
  } catch (e) { checks.push({ name: 'website', ok: false, detail: `Website unreachable: ${e.message}` }); }

  try {
    const url = process.env.SUPABASE_URL;
    if (!url) throw new Error('SUPABASE_URL is not configured');
    const r = await fetch(`${url.replace(/\/$/, '')}/auth/v1/health`, { signal: AbortSignal.timeout(12000) });
    checks.push({ name: 'supabase_auth', ok: r.ok, detail: `Supabase Auth returned HTTP ${r.status}` });
  } catch (e) { checks.push({ name: 'supabase_auth', ok: false, detail: `Supabase check failed: ${e.message}` }); }

  try {
    const r = await supabaseRequest('platform_settings?select=*&limit=1');
    checks.push({ name: 'database', ok: r.ok, detail: `Database REST returned HTTP ${r.status}` });
  } catch (e) { checks.push({ name: 'database', ok: false, detail: `Database check failed: ${e.message}` }); }

  const failures = checks.filter(c => !c.ok);
  const now = new Date().toISOString();
  const messages = [];
  for (const check of checks) {
    try {
      const stateRes = await supabaseRequest(`system_monitor_state?check_name=eq.${encodeURIComponent(check.name)}&select=check_name,is_healthy`, { method: 'GET' });
      if (!stateRes.ok) continue;
      const rows = await stateRes.json();
      const previous = rows[0];
      const changed = !previous || previous.is_healthy !== check.ok;
      if (changed) {
        const message = check.ok ? `✅ B STORE RECOVERED: ${check.detail}` : `🚨 B STORE ALERT: ${check.detail}`;
        messages.push(message);
        await supabaseRequest('system_monitor_state?on_conflict=check_name', {
          method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ check_name: check.name, is_healthy: check.ok, detail: check.detail, checked_at: now }),
        });
        await supabaseRequest('system_logs', {
          method: 'POST', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ level: check.ok ? 'info' : 'error', message, page: '/automatic-monitor' }),
        });
      }
    } catch (e) { console.error('Monitor state update failed:', e.message); }
  }

  for (const message of messages) {
    await Promise.allSettled([sendEmail(message, `${message}\nTime: ${now}`), sendWhatsApp(`${message}\nTime: ${now}`)]);
  }
  return res.status(failures.length ? 503 : 200).json({ ok: failures.length === 0, checkedAt: now, checks, alertsSent: messages.length });
}
