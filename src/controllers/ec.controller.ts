import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { LocationService } from '../services/location.service';
import { PdfService } from '../services/pdf.service';
import { EcDownloadRequestParams } from '../validation/ec.schema';
import { logger } from '../utils/logger';

export class EcController {
  public static async downloadEc(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { district, mandal, village, surveyNo, khataNo } = req.body as EcDownloadRequestParams;
      logger.info('Received EC Download request', { district, mandal, village, surveyNo, khataNo });

      // 1. Ensure authenticated session
      const isAuthenticated = await AuthService.ensureAuthenticated();
      if (!isAuthenticated) {
         res.status(401).json({ error: 'Authentication failed or session expired.' });
         return;
      }

      // 2. Resolve IDs
      logger.info('Resolving Location IDs...');
      const districtInfo = await LocationService.resolveDistrictId(district);
      const mandalInfo = await LocationService.resolveMandalId(districtInfo.id, mandal);
      const villageInfo = await LocationService.resolveVillageId(districtInfo.id, mandalInfo.id, village);
      const surveyInfo = await LocationService.resolveSurveyId(villageInfo.id, surveyNo);
      const khataInfo = await LocationService.resolveKhataId(villageInfo.id, surveyInfo.id, khataNo);

      logger.info('Location IDs resolved successfully', { mandalId: mandalInfo.id, villageId: villageInfo.id, surveyId: surveyInfo.id, khataId: khataInfo.id });

      // 3. Skip getEcDetails (Browser submits directly to downloadEcDetails)
      logger.info('Skipping GET /getEcDetails, proceeding directly to PDF retrieval...');

      // 4. Generate PDF
      const pdfBuffer = await PdfService.generateAndDownloadPdf({
        VillageId: villageInfo.id,
        SurveyId: surveyInfo.id,
        khata: khataInfo.id,
      });

      // 5. Stream PDF
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="EC_${Date.now()}.pdf"`);
      res.send(pdfBuffer);
      
      logger.info('PDF successfully sent to client.');
    } catch (error: any) {
      next(error);
    }
  }
}
