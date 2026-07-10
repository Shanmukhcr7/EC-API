import * as cheerio from 'cheerio';
import { httpService } from './http.service';
import { API_ENDPOINTS } from '../utils/constants';
import { logger } from '../utils/logger';
import { LocationNotFoundError } from '../utils/errors';

interface ParsedOption {
  id: string;
  englishName: string;
  teluguName: string;
}

export class LocationService {
  private static parseOptions(html: string): ParsedOption[] {
    const $ = cheerio.load(html);
    const options: ParsedOption[] = [];
    $('option').each((_, el) => {
      const id = $(el).attr('value');
      const text = $(el).text().trim();

      if (!id || text.toLowerCase().includes('please select')) {
        return;
      }

      const parts = text.split('|');
      const englishName = parts[0]?.trim() || '';
      const teluguName = parts[1]?.trim() || '';

      options.push({
        id,
        englishName,
        teluguName,
      });
    });
    return options;
  }

  private static findOptionId(html: string, targetName: string, entityType: string): { id: string; fullName: string } {
    const options = this.parseOptions(html);

    options.forEach((opt) => {
      logger.debug(`Found ${entityType}:`, { id: opt.id, name: opt.englishName });
    });

    if (options.length === 0) {
      logger.warn(`No options parsed. Raw HTML response:`, { html });
    }

    const targetLower = targetName.toLowerCase();
    const match = options.find((opt) => {
      return (
        opt.englishName.toLowerCase() === targetLower ||
        opt.englishName.toLowerCase().includes(targetLower) ||
        opt.teluguName.toLowerCase() === targetLower ||
        opt.teluguName.toLowerCase().includes(targetLower)
      );
    });

    if (match) {
      logger.debug(`Matched:`, { id: match.id });
      // The original <option> text contains the english|telugu format
      const fullName = match.englishName && match.teluguName 
         ? `${match.englishName}|${match.teluguName}`
         : match.englishName || match.teluguName;
      return { id: match.id, fullName };
    }

    logger.warn(`Available values for ${entityType}:`, options);
    throw new LocationNotFoundError(`${entityType} '${targetName}' not found`);
  }

  public static async resolveDistrictId(districtName: string): Promise<{ id: string; fullName: string }> {
    const html = httpService.sessionContext.searchEcHtml;
    if (!html) {
      throw new Error('searchECDetails HTML is missing from session context. Authentication bootstrap failed.');
    }
    return this.findOptionId(html, districtName, 'District');
  }

  public static async resolveMandalId(districtId: string, mandalName: string): Promise<{ id: string; fullName: string }> {
    const html = await httpService.get<string>(API_ENDPOINTS.GET_MANDAL, {
      params: { district: districtId },
    });
    return this.findOptionId(html, mandalName, 'Mandal');
  }

  public static async resolveVillageId(districtId: string, mandalId: string, villageName: string): Promise<{ id: string; fullName: string }> {
    const html = await httpService.get<string>(API_ENDPOINTS.GET_VILLAGE, {
      params: { mandalId: mandalId },
    });
    return this.findOptionId(html, villageName, 'Village');
  }

  public static async resolveSurveyId(villageId: string, surveyNo: string): Promise<{ id: string; fullName: string }> {
    const html = await httpService.get<string>(API_ENDPOINTS.GET_SURVEY, {
      params: { VillageId: villageId },
    });
    return this.findOptionId(html, surveyNo, 'Survey No');
  }

  public static async resolveKhataId(villageId: string, surveyId: string, khataNo: string): Promise<{ id: string; fullName: string }> {
    const html = await httpService.get<string>(API_ENDPOINTS.GET_KHATA, {
      params: { VillageId: villageId, SurveyId: surveyId },
    });
    return this.findOptionId(html, khataNo, 'Khata No');
  }
}
