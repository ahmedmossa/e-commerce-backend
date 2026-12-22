# Contributing to Core Team 6 — E-Commerce Backend API

Thank you for contributing to the **E-Commerce Backend API** (`v1.2.1` — `Node.js` / `Express.js` / `MongoDB`). To maintain stability across all **11 engineering tracks**, please follow these standard repository rules.

## 1. Branching & Release Flow
- **`main`**: Production release branch (deployed to Vercel).
- **`staging`**: Pre-production release verification branch.
- **`develop`**: Active integration branch across Tracks 01–11.
- **`feature/track-XX-<scope>`**: Isolated track feature branches.

**Promotion Order:** `feature/track-*` ➔ `develop` ➔ `staging` ➔ `main`

> For detailed track ownership, review gates, and governance rules, please refer to [`docs/TEAM_WORKFLOW_AND_GOVERNANCE.md`](docs/TEAM_WORKFLOW_AND_GOVERNANCE.md).

## 2. Local Setup & Verification
1. Copy `.env.example` to `.env` and configure required environment variables (`MONGO_URI`, `JWT_SECRET`, `CLOUDINARY_*`, `STRIPE_*`, `SMTP_*`).
2. Install dependencies:
```bash
    npm install
```
3. Run the automated integration and contract audit test suite before submitting any Pull Request:
```bash
    npm test
```
> All 49 tests across 10 suites (including tests/audit/contract-audit.test.js) must pass.

## 3. Pull Request & Documentation Alignment
* Follow the layered architecture (`routes` ➔ `validations` ➔ `middlewares` ➔ `controllers` ➔ `models`).

* Keep `docs/openapi.json` and technical documentation synchronized whenever endpoints, parameters, or response schemas change.

* Use Conventional Commits (`feat(track-XX): ...`, `fix(track-XX): ...`, `docs(...): ...`, `test(...): ...`).