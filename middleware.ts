import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Define public routes
const isPublicRoute = createRouteMatcher([
  "/", // The new public homepage
  "/sign-in(.*)", 
  "/sign-up(.*)",
  "/track(.*)" // Your public tracking page
]);

// Define admin-only routes
const isAdminRoute = createRouteMatcher([
  "/admin(.*)", // Protect everything inside /admin
]);

// Define protected routes (must be logged in, any role)
const isProtectedRoute = createRouteMatcher([
    "/user-profile(.*)",
    "/dashboard(.*)" // Protect the old dashboard route
]);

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

  // 4. Check if the user is trying to access a general protected route
  if (!userId && isProtectedRoute(req)) {
    return redirectToSignIn();
  }

  // 5. If it's a public route, or they are an admin, allow access
  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};