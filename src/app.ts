import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import path from 'path';
import ecRoutes from './routes/ec.routes';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { AuthService } from './services/auth.service';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

const swaggerDocument = YAML.load(path.join(__dirname, '../swagger.yml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.get('/health', async (req, res) => {
  // Ideally, auth checking would be quick, but to avoid blocking health check if playwright launches:
  // We'll just report basic status. 
  res.json({
    status: 'ok',
    mode: 'http-client',
    authenticated: false, // In a real healthcheck we might check if cookies are present
    version: '1.0.0',
  });
});

app.use('/api/ec', ecRoutes);

app.use(errorHandler);

export default app;
