# Project guidance

## Architecture

- This is a JavaScript React app built with TanStack Start and Vite. Keep the existing route and component conventions.
- The production server adapter is Nitro's Vercel preset. Keep server-only code out of browser bundles.
- Cases are stored in Google Sheets through `src/lib/google-sheets.server.js`; app-specific profiles, authentication, print templates, and uploads use Supabase.
- Use `src/lib/server-fns.js` for authenticated server operations. Validate inputs and enforce role, approval, and record-level authorization on the server.

## Credentials and patient data

- Never commit `.env` files, service-role keys, Google service-account credentials, or patient data.
- Supabase service-role credentials and Google service-account JSON are server-only. Do not expose them through `VITE_` variables.
- Keep `kistsx-d7699be2011d.json` local and ignored by Git. Configure its contents as a server environment variable for hosted deployments.
- Avoid logging authentication tokens, credentials, or patient records.

## Authentication and access

- Supabase Auth is the sole active authentication provider. Newly registered profiles remain unapproved until an administrator approves them.
- Enforce profile approval in both the client auth state and server middleware; never rely only on client-side gating.
- Administrator-only operations must check the authenticated profile's role in the server function.

## Database and deployment

- Put Supabase schema changes in `supabase/migrations/` and keep row-level security policies aligned with server access patterns.
- Keep `.env.example` and `README.md` aligned with required local and Vercel configuration.
- Do not reintroduce Base44 or Cloudflare Vite plugins into the active build/runtime.
- Treat generated route-tree files as generated output; edit route source files instead.

## Validation

- Run the narrowest relevant lint, type/syntax, and build checks available after a change.
- Do not install dependencies unless explicitly authorized or a required validation tool is missing.
