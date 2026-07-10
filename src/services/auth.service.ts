import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { httpService } from './http.service';
import { config } from '../config/config';
import { API_ENDPOINTS } from '../utils/constants';
import { logger } from '../utils/logger';
import { Cookie } from 'tough-cookie';
import { AuthenticationError } from '../utils/errors';

export class AuthService {
  public static async ensureAuthenticated(): Promise<boolean> {
    const cookies = await httpService.jar.getCookies(config.BASE_URL);
    const jsessionId = cookies.find((c) => c.key === 'JSESSIONID');
    
    if (jsessionId && httpService.sessionContext.refererUrl) {
      const now = Date.now();
      const lastAuth = httpService.sessionContext.lastAuthenticatedRequestTime || 0;
      
      // If the last known authenticated request was within the freshness window, consider it fresh
      if (now - lastAuth < config.FRESHNESS_WINDOW_MS) {
        logger.info('Session is considered fresh based on recent activity. Skipping validation.');
        return true;
      }

      try {
        logger.info('Validating existing session via lightweight EC endpoint...');
        // Interceptors automatically add csrf, Referer, and X-Requested-With
        const html = await httpService.get<string>(API_ENDPOINTS.GET_MANDAL, {
           params: { district: '5' }
        });
        
        if (html.includes('<option') && !html.includes('Login')) {
          logger.info('Session is valid. Reusing existing session.');
          return true;
        } else {
          logger.warn('Session cookie exists but lightweight validation failed (Invalid HTML returned).');
        }
      } catch (e) {
        logger.warn('Error validating session with the server, assuming invalid.');
      }
    }

    logger.info('Session invalid or expired. Bootstrapping authentication via Playwright.');
    return await this.bootstrapAuthentication();
  }

  private static async bootstrapAuthentication(): Promise<boolean> {
    let browser: Browser | null = null;
    try {
      browser = await chromium.launch({ headless: config.HEADLESS_MODE });
      const context: BrowserContext = await browser.newContext({
        baseURL: config.BASE_URL,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36'
      });
      const page: Page = await context.newPage();

      await page.route('**/logout**', route => route.abort());
      logger.info('Please complete CAPTCHA and OTP in the opened browser window.');
      await page.goto(API_ENDPOINTS.LOGIN_PAGE);

      await page.waitForURL(new RegExp(API_ENDPOINTS.DASHBOARD, 'i'), { timeout: 0 });
      logger.info('Login successful. Navigating to EC Search Details workflow...');

      // Click the EC Search Details card (using fallback locator since it uses CSS background images)
      await page.locator('.bg-flip16, [onclick*="searchECDetails"]').first().click();

      // Wait for navigation to the searchECDetails page
      await page.waitForURL(/\/searchECDetails/i, { timeout: 30000 });
      logger.debug('Navigated to EC Search Details. Waiting for page initialization...');

      // Wait for the district dropdown or form to appear to confirm it's fully loaded
      await page.waitForSelector('select', { state: 'attached', timeout: 15000 }).catch(() => logger.debug('Select not found, waiting for idle instead'));
      await page.waitForLoadState('networkidle');

      // Extract the stateful URL containing Y3NyZnRva2Vu and actId
      const searchEcUrl = page.url();
      const searchEcHtml = await page.content();
      
      httpService.sessionContext.refererUrl = searchEcUrl;
      httpService.sessionContext.searchEcHtml = searchEcHtml;
      logger.debug('Session context referer URL and HTML captured.');

      const browserCookies = await context.cookies();
      
      // Clear existing cookies in Axios cookiejar
      await httpService.jar.removeAllCookies();

      for (const cookie of browserCookies) {
        const toughCookie = new Cookie({
          key: cookie.name,
          value: cookie.value,
          domain: cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain,
          path: cookie.path || '/',
          secure: cookie.secure,
          httpOnly: cookie.httpOnly,
        });
        await httpService.jar.setCookie(toughCookie, config.BASE_URL);
      }

      httpService.saveCookieJar();
      logger.info('Authentication bootstrap complete. Session context updated.');

      return true;
    } catch (error: any) {
      logger.error('Playwright authentication failed', { error: error.message });
      throw new AuthenticationError(`Playwright authentication failed: ${error.message}`);
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }
}
