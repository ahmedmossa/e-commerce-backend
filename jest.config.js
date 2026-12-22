/**
 * ============================================================================
 * File: jest.config.js
 * Track: Track Testing & Quality Assurance
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Jest configuration for ESM Node.js/Express/Mongoose project
 *              with isolated test environment setup and verbose reporting.
 * ============================================================================
 */

export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  transform: {},
  verbose: true,
  clearMocks: true,
  restoreMocks: true,
  testTimeout: 30000,
  collectCoverageFrom: [
    'controllers/**/*.js',
    'middlewares/**/*.js',
    'models/**/*.js',
    'routes/**/*.js',
    'utils/**/*.js',
    'validations/**/*.js',
    '!**/node_modules/**',
  ],
};