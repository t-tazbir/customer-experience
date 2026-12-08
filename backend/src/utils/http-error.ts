export class HttpError extends Error {
  public readonly code: string;

  constructor(public readonly status: number, message: string, code?: string) {
    super(message);
    this.name = 'HttpError';
    this.code = code ?? (status === 400 ? 'VALIDATION_ERROR'
      : status === 401 ? 'UNAUTHENTICATED'
      : status === 403 ? 'FORBIDDEN'
      : status === 404 ? 'NOT_FOUND'
      : status === 409 ? 'CONFLICT'
      : 'REQUEST_ERROR');
  }
}
