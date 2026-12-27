export {};

// Create a type for the roles
// A user with no role (null) is a "customer"
export type Roles = "admin" | "driver";

declare global {
  interface CustomJwtSessionClaims {
    metadata?: {
      role?: Roles | null;
    };
  }
}