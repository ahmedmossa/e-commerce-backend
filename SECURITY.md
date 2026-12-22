# Security Policy

## Supported Versions
| Version | Supported |
| :--- | :--- |
| `v1.2.x` | Yes |
| `v1.1.x` | Security fixes only |
| `< 1.1.0` | No |


## Implemented Security Controls
- **Authentication & Session Protection:** Password hashing (`bcryptjs`), stateless JWT verification with `passwordChangedAt` / token revocation validation, and OTP rate-limiting with max-attempt lockouts.
- **HTTP & Transport Hardening:** Express `x-powered-by` disabled, baseline security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`), request payload limits (`10kb`), correlation tracing (`X-Request-Id`), and configurable `ALLOWED_ORIGINS` CORS allowlist.
- **Payment & Webhook Integrity:** Raw-body Stripe signature verification (`stripe.webhooks.constructEvent`) and atomic event idempotency via `PaymentLog.stripeEventId`.

## Reporting a Vulnerability
- **Do not** open a public GitHub Issue for security vulnerabilities, exposed endpoints, or credential leaks.
- **Do not** commit `.env` files, database URIs, JWT secrets, or Stripe keys to Git history.
- Report security issues privately to the Team Lead (**Eng. Ahmed Ibrahim Mossa**) via GitHub Private Vulnerability Reporting or direct repository contact.