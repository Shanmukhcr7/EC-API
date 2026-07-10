import axios, { AxiosInstance } from 'axios';
import { wrapper } from 'axios-cookiejar-support';
import { CookieJar } from 'tough-cookie';
import fs from 'fs';
import path from 'path';
import { config } from '../config/config';
import { logger } from '../utils/logger';
import { withRetry } from '../utils/retry';
import { SessionExpiredError } from '../utils/errors';

const BROWSER_DATA_DIR = path.resolve(__dirname, '../../.browser_data');
const COOKIE_JAR_PATH = path.join(BROWSER_DATA_DIR, 'cookiejar.json');

export class HttpService {
  private static instance: HttpService;
  public client: AxiosInstance;
  public jar: CookieJar;
  public sessionContext: { refererUrl?: string; searchEcHtml?: string; lastAuthenticatedRequestTime?: number } = {};

  private constructor() {
    this.ensureBrowserDataDir();
    this.jar = this.loadCookieJar();

    this.client = wrapper(
      axios.create({
        baseURL: config.BASE_URL,
        jar: this.jar,
        withCredentials: true,
        timeout: config.HTTP_TIMEOUT_MS,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Sec-Ch-Ua': '"Google Chrome";v="119", "Chromium";v="119", "Not?A_Brand";v="24"',
          'Sec-Ch-Ua-Mobile': '?0',
          'Sec-Ch-Ua-Platform': '"Windows"',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'same-origin',
          'Sec-Fetch-User': '?1',
          'Upgrade-Insecure-Requests': '1',
        },
      })
    );

    // Setup interceptors for saving cookies and adding CSRF token
    this.client.interceptors.request.use(async (reqConfig) => {
      // Append session Referer if available
      if (this.sessionContext.refererUrl) {
        reqConfig.headers['Referer'] = this.sessionContext.refererUrl;
      }
      
      // If it's an AJAX data request, inject XMLHttpRequest header
      if (reqConfig.url?.includes('getMandal') || reqConfig.url?.includes('getVillage') || reqConfig.url?.includes('getSurvey') || reqConfig.url?.includes('getKhata')) {
         reqConfig.headers['X-Requested-With'] = 'XMLHttpRequest';
      }

      // Append Origin for POST requests
      if (reqConfig.method !== 'get') {
         reqConfig.headers['Origin'] = config.BASE_URL;
      }

      const cookies = await this.jar.getCookies(config.BASE_URL);
      const setAuthCookie = cookies.find((c) => c.key === 'setAuth');
      
      if (setAuthCookie && reqConfig.method !== 'get') {
        const csrfToken = setAuthCookie.value;
        if (reqConfig.data && typeof reqConfig.data === 'object' && !Array.isArray(reqConfig.data) && !(reqConfig.data instanceof Buffer)) {
           reqConfig.data = { ...reqConfig.data, csrf: csrfToken };
        } else if (typeof reqConfig.data === 'string') {
           const params = new URLSearchParams(reqConfig.data);
           params.append('csrf', csrfToken);
           reqConfig.data = params.toString();
        }
      }
      
      // Inject CSRF token into query params for AJAX GET requests
      if (reqConfig.method === 'get' && setAuthCookie && reqConfig.headers['X-Requested-With'] === 'XMLHttpRequest') {
         const csrfToken = setAuthCookie.value;
         if (!reqConfig.params) reqConfig.params = {};
         reqConfig.params.csrf = csrfToken;
      }
      const fullUrl = reqConfig.baseURL ? reqConfig.baseURL + reqConfig.url : reqConfig.url;
      const qs = new URLSearchParams(reqConfig.params).toString();
      const finalUrl = qs ? `${fullUrl}?${qs}` : fullUrl;

      logger.debug(`Outgoing request to ${finalUrl}`, {
         method: reqConfig.method,
         headers: reqConfig.headers
      });

      return reqConfig;
    });

    this.client.interceptors.response.use(
      async (response) => {
        // Step 6: Validate response body immediately
        if (typeof response.data === 'string') {
          if (
             response.data.includes('<title>Bhu Bharati - Telangana</title>') ||
             response.data.includes('href="/Citizen"') ||
             response.data.includes('Transactional Services')
          ) {
             logger.error('Session hijacked/invalidated by WAF! Home Page detected.');
             throw new SessionExpiredError('Session expired: Server returned Home Page HTML.');
          }
        }
        
        // Update freshness timestamp for known authenticated endpoints
        if (response.config.url && (response.config.url.includes('getMandal') || response.config.url.includes('getVillage') || response.config.url.includes('getSurvey') || response.config.url.includes('getKhata') || response.config.url.includes('download'))) {
           this.sessionContext.lastAuthenticatedRequestTime = Date.now();
        }

        const setCookieHeader = response.headers['set-cookie'];
        if (setCookieHeader) {
          const cookiesToSet = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
          for (const cookieStr of cookiesToSet) {
             this.jar.setCookieSync(cookieStr, config.BASE_URL);
          }
        }
        this.saveCookieJar();

        return response;
      },
      (error) => {
        this.saveCookieJar();
        return Promise.reject(error);
      }
    );
  }

  public static getInstance(): HttpService {
    if (!HttpService.instance) {
      HttpService.instance = new HttpService();
    }
    return HttpService.instance;
  }

  private ensureBrowserDataDir() {
    if (!fs.existsSync(BROWSER_DATA_DIR)) {
      fs.mkdirSync(BROWSER_DATA_DIR, { recursive: true });
    }
  }

  private loadCookieJar(): CookieJar {
    if (fs.existsSync(COOKIE_JAR_PATH)) {
      try {
        const data = fs.readFileSync(COOKIE_JAR_PATH, 'utf-8');
        const serializedJar = JSON.parse(data);
        return CookieJar.deserializeSync(serializedJar);
      } catch (err) {
        logger.error('Failed to load cookie jar. Starting fresh.', { error: err });
      }
    }
    return new CookieJar();
  }

  public saveCookieJar() {
    try {
      const serializedJar = this.jar.serializeSync();
      fs.writeFileSync(COOKIE_JAR_PATH, JSON.stringify(serializedJar, null, 2));
    } catch (err) {
      logger.error('Failed to save cookie jar.', { error: err });
    }
  }

  public async get<T>(url: string, configData?: any): Promise<T> {
    return withRetry(async () => {
      const response = await this.client.get(url, configData);
      return response.data;
    });
  }

  public async post<T>(url: string, data?: any, configData?: any): Promise<T> {
    return withRetry(async () => {
      const response = await this.client.post(url, data, configData);
      return response.data;
    });
  }

  public async getCsrfToken(): Promise<string | null> {
    const cookies = await this.jar.getCookies(config.BASE_URL);
    const setAuthCookie = cookies.find((c) => c.key === 'setAuth');
    return setAuthCookie ? setAuthCookie.value : null;
  }
}

export const httpService = HttpService.getInstance();
