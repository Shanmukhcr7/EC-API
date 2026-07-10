import { logger } from './logger';
import { config } from '../config/config';

export async function withRetry<T>(
  operation: () => Promise<T>,
  retries: number = config.MAX_RETRIES,
  delay: number = 1000
): Promise<T> {
  let lastError: Error | unknown;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      logger.warn(`Attempt ${attempt} failed. Retrying in ${delay}ms...`, { error: (error as Error).message });
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  logger.error(`All ${retries} attempts failed.`);
  throw lastError;
}
