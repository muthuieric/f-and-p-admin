# F&P Courier web

Dispatch console for admins, booking portal for customers, and public tracking. Next.js 15, Clerk, Tailwind, SWR, Leaflet.

## Run it

```bash
cp .env.example .env.local   # then fill it in
npm install
npm run dev                  # http://localhost:3000, with the API on :4000
```

`npm run typecheck`, `npm run lint`, `npm test` and `npm run build` must all pass before merging. The build fails on type and lint errors.

## Where things are

| Path | What it is |
|---|---|
| `middleware.ts` | Which role can open which page, and the content security policy |
| `lib/http.ts` | Every API call: retries for reads, idempotency keys, safe error messages |
| `lib/api.ts` | `useApi` (cached reads) and `useApiClient` (writes) |
| `lib/realtime.ts` | `useRealtime`, live events over one shared socket |
| `hooks/use-list.ts` | Paginated lists, with filters and position in the URL |
| `components/common` | Tables, filters, forms, and loading, empty and error states |
| `components/map` | Maps |

## Change the map provider

Pages only use `<MapView>`. To switch provider, write a component that accepts `MapViewProps` (`components/map/types.ts`) and make it the default in `components/map/MapProvider.tsx`. Mapbox tiles need no code: set `NEXT_PUBLIC_MAPBOX_TOKEN`. New tile hosts must also be added to `img-src` in `middleware.ts`.

## Shortcuts

`/` search, `n` new shipment, `?` all shortcuts.
