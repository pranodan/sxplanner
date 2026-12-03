# KIST Surgical Command

TanStack Start app with Supabase authentication and app settings, Google Sheets as the case-record source, and Vercel as the deployment target.

Use Node.js 22.22 or newer within the 22.x series.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Configure the Supabase and Google Sheets environment variables described below.
4. Apply all SQL migrations in `supabase/migrations/` in filename order, including any migrations added after initial setup.
5. Start the app with `npm run dev`.

## Supabase

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project's API settings. Set `SUPABASE_SERVICE_ROLE_KEY` as a server-only secret; never prefix it with `VITE_`.

The migrations create profiles, print templates, source access assignments, and row-level security policies, and backfill profiles for existing Supabase Auth users. New sign-ups are held for admin approval; there are no default app credentials. A Superadmin assigns each approved user KIST, AKB Center, or both. Users assigned both switch between separate workspaces from the app header; the app never combines the two schedules. To bootstrap the first application admin, sign up with the intended admin email, then run this once in the Supabase SQL Editor, replacing the example email:

```sql
update public.profiles
set role = 'admin', approved = true
where lower(email) = lower('admin@example.com');
```

Configure Supabase Auth's site URL and redirect URLs to include the local app origin and the deployed Vercel domain. Enable Google as an OAuth provider in Supabase if Google sign-in is needed.

## Google Sheets

The service-account key file `kistsx-d7699be2011d.json` is intentionally ignored by Git. Locally, `GOOGLE_APPLICATION_CREDENTIALS` points to that file. In Vercel, set `GOOGLE_SERVICE_ACCOUNT_JSON` to the service-account JSON as an environment variable instead; do not upload the JSON key file.

Share each workbook with the service-account email as an editor. Set `GOOGLE_SHEETS_SPREADSHEET_ID` to the KIST workbook ID and `GOOGLE_SHEETS_TAB` to its worksheet tab name.

For AKB Center, set `AKB_GOOGLE_SHEETS_SPREADSHEET_ID` and `AKB_GOOGLE_SHEETS_TAB` (default tab: `Form Responses 1`). The adapter uses fixed column positions because each workbook's column order is stable. KIST uses its 18 clinical columns in A:R; AKB reads and writes only A:P. AKB's blank column C is intentional.

KIST case metadata remains in the KIST worksheet. AKB Center's worksheet has only columns A:P; no Q:W metadata columns are required or written. AKB row identity, ownership, soft deletion, and fields not present in the sheet are stored in Supabase. Clinical case values created or edited in the app are written to the currently selected source only; deletion hides the case without removing its original response row. The AKB print action uses a dedicated admission-appointment layout with one-day-prior, same-day, and custom pre-operative instructions rather than the configurable KIST template.

## Vercel

Connect the repository to Vercel, use `npm run build` as the build command, and configure all variables from `.env.example` in Vercel's project environment settings. The TanStack Start Nitro Vercel preset produces the deployment output. Keep Google credentials and the Supabase service-role key server-side.

This app handles patient and clinical data. Restrict spreadsheet sharing and Vercel/Supabase project access to authorized operators, enable Supabase RLS, and avoid sending service credentials through chat, source control, or client-side variables.
