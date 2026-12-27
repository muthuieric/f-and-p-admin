// Fixed locale and time zone, so the server and browser render the same text
const TZ = "Africa/Nairobi";
const dateTime = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ });
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const money = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

export const formatDateTime = (v: string | Date) => dateTime.format(new Date(v));
export const formatDate = (v: string | Date) => date.format(new Date(v));
export const formatMoney = (v: string | number | null | undefined) => (v == null ? "Not set" : `KES ${money.format(Number(v))}`);

export function formatAgo(v: string | Date, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(v).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return formatDateTime(v);
}

export function formatDuration(seconds: number) {
  const min = Math.max(1, Math.round(seconds / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

export const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
