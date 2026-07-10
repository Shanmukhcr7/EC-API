# Architecture & Documentation

## Architecture
This project is built using a layered architecture:
- **Controllers** orchestrate the flow and handle HTTP boundaries.
- **Services** encapsulate specific business logic (Auth, Location, PDF, EC).
- **Utils/Helpers** manage generic operations (HTTP clients, logging, cryptography, retrying).

## Reverse Engineering Process
The Bhu Bharati portal utilizes standard web session management (JSESSIONID) paired with CSRF tokens. All API endpoints expect data to be accompanied by the current CSRF token derived from the `setAuth` cookie.
To automate this without heavy browser usage:
1. Playwright is used strictly to bypass the initial CAPTCHA and OTP challenges.
2. Once the session is established, cookies are transferred to an Axios CookieJar.
3. Subsequent operations (dropdown resolutions, EC fetch, PDF download) are reverse-engineered standard HTTP requests.

## Session Management & Cookie Rotation
`tough-cookie` and `axios-cookiejar-support` handle cookie persistence. Whenever the server responds with a new `setAuth` cookie, it is automatically saved to `.browser_data/cookiejar.json`. This ensures the session remains valid across service restarts.

## CSRF
The CSRF token is intercepted globally in the `HttpService` Axios interceptor. On every non-GET request (and GET requests where needed), the interceptor extracts the current value of the `setAuth` cookie and appends it to the request payload as `csrf`.

## Encryption
The portal uses AES-CBC-PKCS7 encryption for sensitive payload fields. The `EncryptionService` implements this using CryptoJS. Default keys and IVs discovered from reverse engineering are provided, but can be overridden in the `.env` file.

## HTTP Workflow
1. Request arrives at `/api/ec/download`.
2. Validated via Zod.
3. Authenticated check via `AuthService` (launches Playwright if invalid).
4. `LocationService` retrieves precise internal IDs for the provided Mandal, Village, Survey, and Khata by downloading HTML dropdowns and parsing with Cheerio.
5. `EcService` retrieves the EC HTML snippet.
6. `PdfService` generates a base64 path and resolves it into a binary PDF Buffer.
7. Express streams the Buffer back to the client.

## Challenges & Engineering Decisions
- **Challenge:** Initial Auth required CAPTCHA.
- **Decision:** Rather than building a fragile CAPTCHA solver, a "headful" bootstrap approach is taken where the operator solves the initial CAPTCHA, making the automation 100% reliable post-login.
- **Challenge:** Portal session timeouts.
- **Decision:** Built an auto-recover system. If a request returns 401, the system re-triggers Playwright and replaces the cookies dynamically.

## Future Improvements
- Build a dedicated frontend or WebSocket connection so that when Playwright requires interaction, the user can solve it remotely instead of directly on the server host machine.
- Implement caching in `LocationService` to prevent repetitive HTML lookups for District/Mandal lists.
