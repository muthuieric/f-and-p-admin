import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher(["/", "/sign-in(.*)", "/sign-up(.*)", "/track(.*)", "/privacy-policy", "/terms-of-service", "/cookie-policy"]);
const isAdminRoute = createRouteMatcher([
  "/dashboard(.*)", "/shipments(.*)", "/drivers(.*)", "/vehicles(.*)", "/routes(.*)",
  "/payments(.*)", "/audit(.*)", "/user-management(.*)", "/live-map(.*)", "/reports(.*)", "/pricing(.*)",
  "/customers(.*)", "/payouts(.*)", "/invoices(.*)", "/claims(.*)",
]);
const isCustomerRoute = createRouteMatcher(["/portal(.*)", "/payment(.*)"]);

const api = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api");
const socket = `${api.protocol === "https:" ? "wss" : "ws"}://${api.host}`;

// Error alerts, if they are set up
const sentry = process.env.NEXT_PUBLIC_SENTRY_DSN ? [new URL(process.env.NEXT_PUBLIC_SENTRY_DSN).origin] : [];

// Google Maps, only when it is in use
const google = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ? ["https://*.googleapis.com", "https://*.gstatic.com"] : [];

export default clerkMiddleware(
  async (auth, req) => {
    if (isPublicRoute(req)) return NextResponse.next();

    const { userId, sessionClaims, redirectToSignIn } = await auth();
    if (!userId) return redirectToSignIn();

    const role = sessionClaims?.metadata?.role;
    // Admin first: "/payments" also matches the customer pattern "/payment(.*)"
    if (isAdminRoute(req)) return role === "admin" ? NextResponse.next() : NextResponse.redirect(new URL("/", req.url));
    // Drivers use the mobile app, not the web portal
    if (isCustomerRoute(req) && role === "driver") return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  },
  {
    // Clerk adds the hosts it needs; these are ours
    contentSecurityPolicy: {
      directives: {
        "connect-src": [api.origin, socket, ...sentry, ...google],
        "img-src": ["data:", "blob:", "https://tile.openstreetmap.org", "https://api.mapbox.com", "https://ik.imagekit.io", ...google],
        ...(google.length && {
          "script-src": ["https://maps.googleapis.com", "https://maps.gstatic.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com"],
        }),
        "object-src": ["'none'"],
        "base-uri": ["'self'"],
        "frame-ancestors": ["'none'"],
      },
    },
  },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
