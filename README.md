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
| `TRUST_PROXY` | API | Number of proxies in front of the API. If it is wrong, rate limits and the M-Pesa address check are wrong too |
| `MAPBOX_TOKEN`, `NEXT_PUBLIC_MAPBOX_TOKEN` | API, web | Needed before real traffic. The free map services are for light use |

In Clerk, add `{"metadata": "{{user.public_metadata}}"}` to the session token. The web app needs it to recognise admins.

## Check by hand after a release

- Sign in as admin, driver and customer. Only the admin can open `/dashboard`.
- Book a prepaid shipment for a small amount, pay it, and see the receipt appear without reloading. Then cancel a prompt and retry it.
- Assign the shipment to a driver. On a real phone: accept, scan three times, then deliver with a signature. Repeat with a delivery code.
- During delivery, open `/track` in a private window and watch the rider move. Turn on flight mode: "Last known position" appears after five minutes. Turn it off: the missed route is sent.
- On a real phone, turn on flight mode, then scan and deliver a job with a signature. Close and reopen the app: the job is still there, marked "Not sent yet". Turn flight mode off: it is sent, with the time it was signed.
- Close the driver app, assign that driver a job, and see the alert arrive. Tap it: the job opens. Under Drivers, "Job alerts are off" marks drivers to phone instead.
- Report a failed delivery, and find it in the dashboard and the audit log.

## Known limits

- Rate limits, short-lived caches and live events are held in memory, so run **one** API instance. To run more, move them to Redis (`server/src/lib/cache.js`, `server/src/middleware/rateLimit.js`, and the Socket.IO Redis adapter in `server/src/realtime.js`).
- M-Pesa doesn't sign its callbacks. They are checked with a secret in the URL and Safaricom's address list.
- The driver app shares location only while it is open.
