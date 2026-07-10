import { httpService } from './http.service';
import { API_ENDPOINTS } from '../utils/constants';
import { logger } from '../utils/logger';
import { PdfGenerationError } from '../utils/errors';

export class PdfService {
  public static async generateAndDownloadPdf(params: {
    VillageId: string;
    SurveyId: string;
    khata: string;
  }): Promise<Buffer> {
    logger.info('Requesting PDF generation...');
    
    const formData = new URLSearchParams();
    formData.append('VillageId', params.VillageId);
    formData.append('SurveyId', params.SurveyId);
    formData.append('khata', params.khata);

    // 1. Generate PDF and get Base64 encoded file path
    const response1 = await httpService.client.post<string>(API_ENDPOINTS.DOWNLOAD_EC_DETAILS, formData.toString(), {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': '*/*',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'same-origin',
      },
      responseType: 'text',
    });

    const filePathBase64 = response1.data;
    if (!filePathBase64 || typeof filePathBase64 !== 'string' || filePathBase64.includes('<title>')) {
      throw new PdfGenerationError('Failed to retrieve PDF file path from portal.');
    }

    logger.debug('PDF path generated successfully. Downloading file...');

    // 2. Download the actual PDF buffer
    // Axios returns string by default for get, we need arraybuffer for PDF
    const response2 = await httpService.client.get(API_ENDPOINTS.DOWNLOAD_MV_CERTIFICATE, {
      params: {
        filePath: filePathBase64, // Preserving exact format returned by server
      },
      responseType: 'arraybuffer',
    });

    return Buffer.from(response2.data);
  }
}
