import { Router, Request, Response, NextFunction } from 'express';
import { EcController } from '../controllers/ec.controller';
import { ecDownloadSchema } from '../validation/ec.schema';
import { AnyZodObject } from 'zod';

const router = Router();

const validate = (schema: AnyZodObject) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      return next();
    } catch (error) {
      return res.status(400).json(error);
    }
  };

router.post('/download', validate(ecDownloadSchema), EcController.downloadEc);

export default router;
