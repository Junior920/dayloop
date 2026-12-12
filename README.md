# Dayloop | Account milestone

The public home page contains simulated queues and appointments. Real Supabase email accounts are available at /sign-in once configured. An account preference cannot grant access to any business. Branch onboarding, permissions, booking storage, payments and notifications are future work.

## Local setup

Use Node 24 LTS and npm. Create a dedicated Supabase project with email/password authentication, email confirmation and an allowed redirect URL of http://localhost:3000/auth/callback. Set the site URL to http://localhost:3000. Keep default link templates. The installer writes .env.local with SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and DAYLOOP_ORIGIN. Never commit this file. No admin key or SQL is required.

After the initial installation, use npm run dev. Confirm email and recovery links in the same browser profile. Recovery signs you in at /account where you can set a new password. To test access controls, sign out and navigate to /account.

## Project

- src/app/auth contains the server actions and PKCE callback.
- src/lib/auth.ts and src/proxy.ts handle server-side sessions.
- src/components/Credentials.tsx and Access.tsx provide form and account views.
- src/components/Booking.tsx and Scene.tsx are the demo and illustration.
- Use npm run lint, npm run check and npm run build before shipping.

Use a dedicated production origin, redirect allowlist and email delivery configuration before deployment. Never grant permissions based on profile metadata.
