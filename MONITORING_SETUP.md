# B STORE automatic monitoring setup

The project now includes a Vercel scheduled monitor (`/api/monitor`) that checks the public website, Supabase Auth, and a Supabase database read every five minutes. It sends an email and WhatsApp alert when a check changes from healthy to failed, and a recovery alert when it becomes healthy again. Changes are also written to `system_logs` for the admin dashboard.

## 1. Run the Supabase migration

In Supabase Dashboard → SQL Editor, run:

`supabase/migrations/202612030002_automatic_monitoring.sql`

## 2. Add these Vercel Environment Variables

Set them for Production (and Preview if needed):

- `SITE_URL` = `https://b-store1.vercel.app`
- `SUPABASE_URL` = your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase service-role key (SECRET; server-side only)
- `CRON_SECRET` = a long random secret used to protect the monitor endpoint
- `MONITOR_ALERT_EMAIL` = `mawuenyegahwovenu@gmail.com`
- `MONITOR_ALERT_PHONE` = `+233597699623`
- `BREVO_API_KEY` = your existing Brevo API key (email alerts)
- `WHATSAPP_ACCESS_TOKEN` = Meta WhatsApp Cloud API access token
- `WHATSAPP_PHONE_NUMBER_ID` = Meta WhatsApp Cloud API phone number ID

Never add the service-role key, Brevo key, WhatsApp token, or CRON secret to any `VITE_` variable or frontend source file.

## 3. Deploy

Deploy this project to Vercel. Vercel Cron will call `/api/monitor` every five minutes. Confirm the cron is enabled in the Vercel project dashboard. The first successful/failed state is recorded; alerts are sent on state changes to avoid repeated messages every five minutes.

## Important limitations

- Email alerts require a working Brevo account/API key and sender verification.
- WhatsApp alerts require a configured Meta WhatsApp Cloud API number/token and an eligible recipient. Meta may require approved templates for business-initiated messages outside the customer-service window; plain text delivery is not guaranteed until configured and tested.
- This first monitor checks website availability, Supabase Auth, and database read access. It does not yet verify individual Paystack transactions, stuck orders, seller uploads, or notification delivery. Those need event-specific checks and should be added separately after confirming the relevant database fields and webhook flows.
