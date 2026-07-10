import app from './app';
import { config } from './config/config';
import { logger } from './utils/logger';

const startServer = () => {
  try {
    app.listen(config.PORT, () => {
      logger.info(`Server is running in ${config.NODE_ENV} mode on port ${config.PORT}`);
    });
  } catch (error: any) {
    logger.error(`Error starting server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
