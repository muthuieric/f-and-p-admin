export {};

// Create a type for the roles
export type Roles = "admin" | "driver" | "customer";

declare global {
  interface CustomJwtSessionClaims {
    metadata: {
      role?: Roles;
    };
  }
}