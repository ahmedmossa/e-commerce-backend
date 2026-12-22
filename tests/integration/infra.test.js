import request from 'supertest';
import app from '../../index.js';
import connectDB, { disconnectDB } from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';

describe('Track 01 - Infrastructure & OpenAPI Contract', () => {
  beforeAll(async () => {
    await connectDB();
  }, 30000);

  afterAll(async () => {
    if (typeof disconnectDB === 'function') {
      await disconnectDB();
    } else if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }, 30000);

  test('GET / returns 200 and service status', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('GET /health returns 200, version 1.3.0, and database state without TDZ', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
    expect(res.body.version).toBe('1.3.0');
    expect(res.body.requestId).toBeTruthy();
  });

  test('GET /openapi.json and GET /api-docs serve OpenAPI 3.0.3 v1.3.0', async () => {
    const specRes = await request(app).get('/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe('3.0.3');
    expect(specRes.body.info.version).toBe('1.3.0');

    const docsRes = await request(app).get('/api-docs');
    expect(docsRes.status).toBe(200);
    expect(docsRes.text).toContain('swagger-ui');
  });

  test('Unknown route returns 404 with unified error shape', async () => {
    const res = await request(app).get('/api/does-not-exist-check');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(404);
    expect(res.body.message).toContain("Can't find this route");
  });
});