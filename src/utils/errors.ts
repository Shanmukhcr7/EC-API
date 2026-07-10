export class AuthenticationError extends Error {
  constructor(message: string = 'Authentication failed or session expired.') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class SessionExpiredError extends Error {
  constructor(message: string = 'Session expired.') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

export class LocationNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocationNotFoundError';
  }
}

export class PdfGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfGenerationError';
  }
}
