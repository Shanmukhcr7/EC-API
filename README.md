# Bhu Bharati EC Automation API

An enterprise-grade backend service that retrieves Encumbrance Certificates (EC) from the Telangana Bhu Bharati Portal.

## Architecture

This service acts as a headless automation layer on top of the stateful Bhu Bharati portal. 
Because the portal heavily relies on `JSESSIONID`, deep-linking CSRF protection, and Referer validation, the API leverages a hybrid strategy:

1. **Authentication Bootstrap (Playwright)**: When a fresh session is needed, Playwright launches headlessly to solve the CAPTCHA, submit login credentials, and navigate to the final `searchECDetails` dashboard.
2. **Session Context Migration**: The active browser cookies (`JSESSIONID`, `setAuth`, etc.) and the stateful Referer URL (containing `actId`) are extracted and seeded into an Axios `CookieJar`.
3. **High-Speed API Layer (Axios)**: Subsequent data retrieval (resolving District, Mandal, Village, Khata, and fetching the PDF) is performed entirely in Node.js using `axios-cookiejar-support`.

## Environment Variables

Copy `.env.example` to `.env` and configure:

```
PORT=3000
NODE_ENV=development
BASE_URL=https://bhubharati.telangana.gov.in
HEADLESS_MODE=true

# Security
ENCRYPTION_KEY="<base64 key>"
ENCRYPTION_IV="<base64 iv>"

# Tuning
FRESHNESS_WINDOW_MS=300000
HTTP_TIMEOUT_MS=30000
MAX_RETRIES=3
```

## Session Reuse Strategy

To avoid tripping Web Application Firewalls (WAF) or hitting rate limits:
- The system caches the timestamp of the last successful data retrieval.
- If a new request arrives within the `FRESHNESS_WINDOW_MS` (e.g., 5 minutes), it is instantly considered valid.
- If the session is older, the system performs a lightweight validation (`GET /getMandalFromDivisionCitizenPortal`).
- Playwright is ONLY triggered if the lightweight validation fails.

## API Usage

The API is fully documented via Swagger. Once the server is running, visit:
`http://localhost:3000/api-docs`

### Example Request

```bash
curl -X POST http://localhost:3000/api/ec/download \
  -H "Content-Type: application/json" \
  -d '{
    "district": "Rangareddy",
    "mandal": "Serilingampalle",
    "village": "Kancha Gachibowli",
    "surveyNo": "12/1/అ/1/2",
    "khataNo": "60001"
  }' --output EC_Certificate.pdf
```

## Troubleshooting

- **502 Bad Gateway (PdfGenerationError)**: The upstream server failed to generate the PDF buffer. This is usually an issue with the Telangana portal itself.
- **404 Not Found (LocationNotFoundError)**: Ensure the names provided exactly match the options available on the Bhu Bharati portal.
- **401 Unauthorized (AuthenticationError)**: The credentials provided in the encryption service may be invalid, or the portal is blocking headless Chrome. Ensure `HEADLESS_MODE` is configured correctly.
