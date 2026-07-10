# Changelog

## [1.0.0] - Production Hardening

### Added
- Implemented `FRESHNESS_WINDOW_MS` to intelligently skip session validation if recent requests succeeded.
- Added `Swagger` API documentation available at `/api-docs`.
- Added custom typed errors (`AuthenticationError`, `SessionExpiredError`, `LocationNotFoundError`, `PdfGenerationError`) mapped strictly to Express middleware.
- Centralized configuration management using Zod in `config.ts` mapping from `.env`.

### Changed
- Replaced the heavy `GET /CitizenDashboard` validation strategy with a lightweight AJAX endpoint check to mirror the active browser context exactly.
- Stripped verbose diagnostic and experimental logging. Production logging is now strictly constrained to major lifecycle events (INFO) and debugging streams (DEBUG).
- Removed dependency on the intermediate `getEcDetails` endpoint to strictly mirror the browser form-submission behavior to `downloadEcDetails`.

### Removed
- Deleted `diagnostics.service.ts` and `experiments.service.ts`.
- Removed diagnostic filesystem dumps and forensic intercepts.
