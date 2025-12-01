import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/track(.*)",
  "/privacy-policy",
  "/terms-of-service",
  "/cookie-policy"
]);

const isAdminRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/shipments(.*)",
  "/drivers(.*)",
  "/vehicles(.*)",
  "/user-management(.*)",
  "/live-map(.*)"
]);

const isCustomerRoute = createRouteMatcher(["/portal(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  const { userId, sessionClaims, redirectToSignIn } = await auth();
  const role = sessionClaims?.metadata?.role;

  // 1. Public Routes: Allow
  if (isPublicRoute(req)) return NextResponse.next();

  // 2. Protected Routes: Check Login
  if (!userId) return redirectToSignIn();

  // 3. Admin Protection
  if (isAdminRoute(req)) {
    if (role !== "admin") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  // 4. Customer/Driver Protection on Portal
  if (isCustomerRoute(req)) {
    if (role === "driver") {
      // Drivers use the mobile app, not the web portal
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};