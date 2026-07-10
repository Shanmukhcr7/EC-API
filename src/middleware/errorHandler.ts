import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { AuthenticationError, SessionExpiredError, LocationNotFoundError, PdfGenerationError } from '../utils/errors';
import { ZodError } from 'zod';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  logger.error('Unhandled Error', { error: err.message, stack: err.stack, path: req.path });

  if (err instanceof AuthenticationError || err instanceof SessionExpiredError) {
    return res.status(401).json({ error: err.message });
  }

  if (err instanceof LocationNotFoundError) {
    return res.status(404).json({ error: err.message });
  }

  if (err instanceof PdfGenerationError) {
    return res.status(502).json({ error: 'Failed to generate PDF from upstream service.' });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation Failed', details: err.errors });
  }

  res.status(500).json({ error: 'Internal Server Error' });
};
