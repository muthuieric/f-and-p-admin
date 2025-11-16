import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Define public routes
const isPublicRoute = createRouteMatcher([
  "/", // The public homepage
  "/sign-in(.*)", 
  "/sign-up(.*)",
  "/track(.*)" // Your public tracking page
]);

// --- THIS IS THE FIX ---
// Define the routes that are protected (admin-only)
// These are the *actual* URLs, not the folder names.
const isAdminRoute = createRouteMatcher([
  "/admin(.*)", // The user-management page
  "/dashboard(.*)",
  "/shipments(.*)",
  "/drivers(.*)",
  "/vehicles(.*)",
  "/routes(.*)",
  "/live-map(.*)"
]);

// Define customer-only routes
const isCustomerRoute = createRouteMatcher(["/portal(.*)"]);

// Define general protected routes (must be logged in, any role)
const isProtectedRoute = createRouteMatcher(["/user-profile(.*)", "/redirect(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  
  // --- THIS IS THE FIX ---
  // We must 'await auth()' to get the helper functions and session
  const { userId, sessionClaims, redirectToSignIn } = await auth();

  // 1. Check if the user is trying to access an admin route
  if (isAdminRoute(req)) {
    // 2. If they are not logged in, redirect to sign-in
    if (!userId) {
      // This will use your .env.local setting
      return redirectToSignIn();
    }
    
    // 3. If they are logged in, check if they have the 'admin' role
    if (sessionClaims?.metadata?.role !== "admin") {
      // 4. If not an admin, deny access by redirecting to the public homepage
      const homeUrl = new URL('/', req.url);
      return NextResponse.redirect(homeUrl);
    }
  }

  // 2. Check Customer Portal Routes
  if (isCustomerRoute(req)) {
    if (!userId) return redirectToSignIn(); // Not logged in
    
    // Check for driver role
    if (sessionClaims?.metadata?.role === "driver") {
      return NextResponse.redirect(new URL('/', req.url)); // Drivers can't see customer portal
    }
    // Admins and Customers (null role) are allowed
  }

  // 3. Handle General Protected Routes
  if (isProtectedRoute(req)) {
    if (!userId) return redirectToSignIn(); // Not logged in
  }
  
  // 4. Handle Public Routes
  // If it's a public route, or we've passed all checks, allow the request.
  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};