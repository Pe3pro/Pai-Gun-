# Supabase setup notes

The app currently runs in browser-local demo mode. The migration prepares a hosted Postgres schema with public destination reads and owner-only booking, cost, expense, settings, and notification access.

## Owner access

Create the single owner account through the Supabase Dashboard or a trusted admin process. Disable public sign-ups. Set the owner's app_metadata role to `owner` from a trusted server/admin tool. Never set owner roles from browser input. The service-role secret must stay in server-side secrets only.

## Public bookings

Guest bookings should be sent to the `create-booking-request` Edge Function. The function validates input and inserts the request with a server-side secret. Anonymous clients receive only a public reference, never booking rows or contact data.

## Notifications

The first release is configured to notify the owner by email and LINE Official Account when a booking request arrives. Email the customer a confirmation only when they supplied an email address. Provider keys must be stored as Edge Function secrets. WhatsApp is a customer contact channel, not an owner notification channel in this first release.

## Required project configuration

- Supabase project URL and publishable/anon key for the browser client
- Owner account, owner role assignment, and redirect URL allowlist
- Email provider API key and verified sender address for transactional email
- Deployment host and production domain

Do not commit secret keys or private bank/payment details to this project.

## Owner login and notification prerequisites

The requested first release uses owner-only password login. Customers submit booking requests as guests. Supabase Auth, Postgres, Storage and Edge Functions are prepared in the `supabase` folder. The online features remain inactive until a Supabase project is connected.

For owner notifications, the Edge Function supports email plus LINE Official Account Messaging API. LINE push messages require an enabled Messaging API channel, a channel access token, and the owner's LINE user ID. The owner must have added/followed the Official Account so the account can receive push messages. See [LINE Messaging API setup](https://developers.line.biz/en/docs/messaging-api/getting-started/), [push messages](https://developers.line.biz/en/docs/messaging-api/sending-messages/) and [getting user IDs](https://developers.line.biz/en/docs/messaging-api/getting-user-ids/).

Email notifications use Resend in this scaffold and require an API key and verified sender. Supabase and LINE secrets must be configured as Edge Function secrets; only the Supabase project URL and publishable key belong in `supabase-config.js`.

The current local app still has a demo mode. Before live use, configure the project, deploy the migration and Edge Function, set the owner role from a trusted admin path, add the owner LINE user ID, and host the site on an allowed HTTPS domain.
