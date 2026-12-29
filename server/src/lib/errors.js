/** An error whose message is safe to show to users. */
export class ApiError extends Error {
  constructor(status, code, detail, extra = {}) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const badRequest = (code, detail) => new ApiError(400, code, detail);
export const unauthorized = () => new ApiError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
export const forbidden = (detail = 'You do not have access to this.') => new ApiError(403, 'FORBIDDEN', detail);
export const twoStepRequired = () => new ApiError(403, 'TWO_STEP_REQUIRED', 'Enter the code from your authenticator app in the console first.');
export const notFound = (what = 'Resource') => new ApiError(404, 'NOT_FOUND', `${what} not found.`);
export const conflict = (code, detail) => new ApiError(409, code, detail);
