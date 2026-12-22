/**
 * @file api/index.js
 * @description Vercel Serverless Function entry bridge for Core Team 6 E-Commerce Backend API.
 *
 * Role & Architecture:
 * - Serves as Vercel's native `api/` serverless entry point so all incoming HTTP requests
 *   rewritten via `vercel.json` preserve their original `req.url` (e.g., `/health`, `/api-docs`,
 *   `/openapi.json`, and `/auth/*`) without triggering legacy `builds` configuration warnings.
 * - Delegates request execution, MongoDB connection caching, and Express routing directly
 *   to `../server.js`, keeping local Node.js and Vercel Serverless runtime behavior unified.
 */
export { default } from '../server.js';