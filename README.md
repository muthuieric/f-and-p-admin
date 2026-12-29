# F&P Courier

- [`server/`](server): Express API, Postgres through Prisma, live events through Socket.IO
- [`web/`](web/README.md): dispatch console, customer portal, public tracking
- The driver app is a separate repository, `f-and-p-mobile-app`

## Run it locally

```bash
cd server && cp .env.example .env && npm install && npm run build && npm run migrate && npm run dev
cd web && cp .env.example .env.local && npm install && npm run dev
```

`npm run migrate` changes whichever database `DATABASE_URL` points to. Check it first.

## Tests

The API tests need a throwaway local Postgres. They erase it, and refuse to run against any other host.

```bash
docker run -d --name fp-test-db -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=test -e POSTGRES_DB=fp_test postgres:16-alpine
cd server && npm test
cd web && npm run typecheck && npm run lint && npm test && npm run build
```

## Release order

1. Back up the database, or create a Neon branch.
2. `npm run migrate` in `server/`. It only adds tables, columns and indexes, and replaces two indexes, so the old API keeps working.
3. Set the new environment variables (below) and deploy the API.
4. Deploy the web app.
5. Release the driver app as a new build. Riders get job alerts only from this version on. Old versions can still update deliveries, but they stop sending live positions and receiving payment results.

## Environment variables to set

Job alerts to riders need no variable here, but Android phones need Firebase set up first: see the driver app's README.

Every variable is described in [`server/.env.example`](server/.env.example) and [`web/.env.example`](web/.env.example).

| Variable | Where | Why |
|---|---|---|
| `NODE_ENV=production` | API | Turns on the production checks |
| `CORS_ORIGINS` | API | Required. The web app's address |
| `MPESA_ENV=production` and all `MPESA_*` | API | Required to take real payments. The API won't start if one is missing |
| `MPESA_CALLBACK_SECRET` | API | Payment results without it are refused |
| `DEFAULT_SHIPMENT_AMOUNT` | API | Price used when dispatch hasn't set one |
| `DELIVERY_OTP_SECRET` | API | Turns on delivery codes |
| `TWO_STEP_SECRET` | API | Encrypts what admins' authenticator codes are made from. Uses `DELIVERY_OTP_SECRET` when empty. The API won't start without one of them |
| `TRUST_PROXY` | API | Number of proxies in front of the API. If it is wrong, rate limits and the M-Pesa address check are wrong too |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | API | Texts the receiver through Africa's Talking when the rider sets off, and when a package is left with somebody. Each text costs money |
| `WEB_URL` | API | The web app's address, for the tracking link in texts |
| `LATE_AFTER_HOURS` | API | When reports count a delivery as late. Default 24 |
| `LOCATION_RETENTION_DAYS` | API | Older rider positions are deleted for good, starting six hours after the API starts. Default 90 |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | API, web | Error alerts. Names, phone numbers and emails are removed |
| `SMS_ASK_LOCATION` | API | Asks the receiver by text to pin their location. On by default, and costs one more text per delivery |
| `COLLECT_GOODS` | API | Lets riders collect money for shops. Off by default: see below |
| `GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | API, web | Google Maps. Set both or neither, with two separate restricted keys |
| `MAPBOX_TOKEN`, `NEXT_PUBLIC_MAPBOX_TOKEN` | API, web | Needed before real traffic. The free map services are for light use |

The receiver's link in texts works only with `DELIVERY_OTP_SECRET` and `WEB_URL` set. Changing the secret breaks links that were already sent.

Prices and rider pay are set in the web console, under Prices, and are off until you turn them on.

In Clerk, add `{"metadata": "{{user.public_metadata}}"}` to the session token. The web app needs it to recognise admins.

## Check by hand after a release

- Sign in as admin, driver and customer. Only the admin can open `/dashboard`.
- Book a prepaid shipment for a small amount, pay it, and see the receipt appear without reloading. Then cancel a prompt and retry it.
- Assign the shipment to a driver. On a real phone: accept, scan three times, then deliver with a signature. Repeat with a delivery code.
- During delivery, open `/track` in a private window and watch the rider move. Turn on flight mode: "Last known position" appears after five minutes. Turn it off: the missed route is sent.
- On a real phone, turn on flight mode, then scan and deliver a job with a signature. Close and reopen the app: the job is still there, marked "Not sent yet". Turn flight mode off: it is sent, with the time it was signed.
- Close the driver app, assign that driver a job, and see the alert arrive. Tap it: the job opens. Under Drivers, "Job alerts are off" marks drivers to phone instead.
- Set prices, then book from the portal with both addresses pinned: the price shown is the price M-Pesa asks for.
- With SMS set up, collect a package, open the link in the text on another phone, and pin a location. The rider's Navigate button goes to that point.
- Report a failed delivery, choose a new time from the texted link, and find it again under Shipments, "Not finished".
- With SMS set up, scan a shipment to start delivery and check the text on the receiver's phone.
- Hand a package over with a photo. Open the shipment, and check the photo and the name.
- Report a failed delivery, and find it in the dashboard and the audit log.

## Money that belongs to shops

With `COLLECT_GOODS=true`, a shop can ask the rider to collect the price of its goods.

- The receiver pays by M-Pesa into your account. The rider can't complete the delivery until M-Pesa confirms it.
- **Shop payouts** lists what you owe each shop. Send the money yourself, then record the reference. The system never sends money.
- Reports keep this money apart from your income.
- You hold other people's money until you send it. Ask an accountant or lawyer which rules apply before you switch this on.

Invoices for monthly accounts are statements. They are not KRA eTIMS tax invoices.

## Payments that need a person

M-Pesa's confirmation sometimes never arrives. The API then asks M-Pesa itself, ten times over about 17 hours. **Payments → Needs checking** lists what is left:

- *Paid, but no receipt*: M-Pesa confirmed the payment when asked. That answer has no receipt number, so find it in your M-Pesa statement.
- *No answer*: look in the statement before asking the customer to pay again.
- *Mismatch*: the amount received was less than the price.

## Security

- `server/test/security.test.js` holds the attacks that were tried on this system. Add a test there when you fix a new one.
- **Driver app 1.0** marked jobs delivered before sending proof, so a rider could skip the proof. The API now refuses that. If riders still use 1.0, set `ALLOW_OLD_DRIVER_APP=true` until all of them have updated, then remove it.
- **Admins enter a code from an authenticator app**, and again after 12 hours. The API checks it on every admin request, so a stolen password or sign-in is not enough. Every admin should set it up right after the release: until then, whoever signs in first can. `ADMIN_TWO_STEP=false` switches it off, for your own computer.
- An admin who lost their phone uses a recovery code, or another admin resets them under Users. If the only admin has lost both, run `npm run reset-two-step -- user_123` on the server, with the user id from Clerk.
- **Signatures and photos** are private files. The API gives out links that stop working after one to two hours. Files uploaded before this are still public: turn on "Restrict unsigned image URLs" in ImageKit's security settings to close those too.
- **Pins in the wrong place:** a customer's booking gets no automatic price when a pin is more than 5 km from the typed address. Deliveries made more than 5 km from the pin are marked too. Both are under Shipments, "Map pins: To check". An address the map doesn't know can't be compared.
- Without the receiver's private link, tracking doesn't show the exact delivery point.
- Browser sign-ins are accepted only from the addresses in `CORS_ORIGINS`.
- Report a leaked secret as an incident: replace it at the provider first, then in the settings.

## Known limits

- Rate limits, short-lived caches and live events are held in memory, so run **one** API instance. To run more, move them to Redis (`server/src/lib/cache.js`, `server/src/middleware/rateLimit.js`, and the Socket.IO Redis adapter in `server/src/realtime.js`).
- M-Pesa doesn't sign its callbacks. They are checked with a secret in the URL and Safaricom's address list.
- The driver app shares location while it is open, and with the phone locked only during an accepted job.
