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

The migration creates profiles, print templates, and row-level security policies. New sign-ups are held for admin approval. Create the first application admin by signing up, then changing that user's `profiles.role` to `admin` and `profiles.approved` to `true` in the Supabase SQL Editor.

Configure Supabase Auth's site URL and redirect URLs to include the local app origin and the deployed Vercel domain. Enable Google as an OAuth provider in Supabase if Google sign-in is needed.

## Google Sheets

The service-account key file `kistsx-d7699be2011d.json` is intentionally ignored by Git. Locally, `GOOGLE_APPLICATION_CREDENTIALS` points to that file. In Vercel, set `GOOGLE_SERVICE_ACCOUNT_JSON` to the service-account JSON as an environment variable instead; do not upload the JSON key file.

Share the spreadsheet with the service-account email as an editor. Set `GOOGLE_SHEETS_SPREADSHEET_ID` to the ID from the spreadsheet URL and `GOOGLE_SHEETS_TAB` to the worksheet tab name (defaults to `Cases`).

The worksheet's first row must use these exact headers:

`id, patient_name, patient_age, sex, consultant, chronic_diseases, chronic_disease_other, diagnosis, surgery_date, side, procedure, anesthesia, npo_status, graft_harvest, graft_other, contact_number, financial_coverage, package_type, referral_application, implant, created_by_id, created_date, updated_date`

Array-valued fields are stored as JSON strings in their cells. The app does not automatically copy Base44 records into the spreadsheet; migrate existing records deliberately before switching production traffic.

## Vercel

Connect the repository to Vercel, use `npm run build` as the build command, and configure all variables from `.env.example` in Vercel's project environment settings. The TanStack Start Nitro Vercel preset produces the deployment output. Keep Google credentials and the Supabase service-role key server-side.

This app handles patient and clinical data. Restrict spreadsheet sharing and Vercel/Supabase project access to authorized operators, enable Supabase RLS, and avoid sending service credentials through chat, source control, or client-side variables.
