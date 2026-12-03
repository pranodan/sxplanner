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

The migrations create profiles, print templates, and row-level security policies, and backfill profiles for existing Supabase Auth users. New sign-ups are held for admin approval; there are no default app credentials. To bootstrap the first application admin, sign up with the intended admin email, then run this once in the Supabase SQL Editor, replacing the example email:

```sql
update public.profiles
set role = 'admin', approved = true
where lower(email) = lower('admin@example.com');
```

Configure Supabase Auth's site URL and redirect URLs to include the local app origin and the deployed Vercel domain. Enable Google as an OAuth provider in Supabase if Google sign-in is needed.

## Google Sheets

The service-account key file `kistsx-d7699be2011d.json` is intentionally ignored by Git. Locally, `GOOGLE_APPLICATION_CREDENTIALS` points to that file. In Vercel, set `GOOGLE_SERVICE_ACCOUNT_JSON` to the service-account JSON as an environment variable instead; do not upload the JSON key file.

Share the spreadsheet with the service-account email as an editor. Set `GOOGLE_SHEETS_SPREADSHEET_ID` to the ID from the spreadsheet URL and `GOOGLE_SHEETS_TAB` to the worksheet tab name.

The app reads the first 18 columns of the `Form responses 1` tab by fixed position and validates their headers in order. Do not reorder or insert columns A:R. The current order is `Timestamp`, `Name of the patient`, `Age of the Patient`, `Sex`, `Consultant in charge`, `Any Chronic Diseases`, `Diagnosis`, `Date of Surgery`, `Side to be operated`, `Procedure`, `Type of Anesthesia`, `NPO status`, `Graft Harvest`, `Contact Number`, `Financial Coverage`, `Package Type`, `Referral application`, `Implant`.

The app reserves columns S:X for its metadata: `id`, `chronic_disease_other`, `graft_other`, `created_by_id`, `updated_date`, and `deleted_at`. It initializes IDs for existing and newly submitted form rows. Deleting a case sets `deleted_at` rather than removing the original form response. Existing form rows have no app owner, so only admins can edit or delete them. The app does not automatically copy Base44 records into the spreadsheet.

## Vercel

Connect the repository to Vercel, use `npm run build` as the build command, and configure all variables from `.env.example` in Vercel's project environment settings. The TanStack Start Nitro Vercel preset produces the deployment output. Keep Google credentials and the Supabase service-role key server-side.

This app handles patient and clinical data. Restrict spreadsheet sharing and Vercel/Supabase project access to authorized operators, enable Supabase RLS, and avoid sending service credentials through chat, source control, or client-side variables.
