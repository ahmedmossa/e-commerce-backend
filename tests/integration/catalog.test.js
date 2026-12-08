import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import connectDB from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

// Valid 1x1 transparent PNG buffer so Multer + validateImageContent accept it
const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const uploadToCloudinaryMock = jest.fn().mockResolvedValue({
  url: 'https://res.cloudinary.com/demo/image/upload/v1/test-image.png',
  public_id: 'test_public_id_123',
});

const destroyCloudinaryMock = jest.fn().mockResolvedValue({ result: 'ok' });

jest.unstable_mockModule('../../utils/cloudinaryUpload.js', () => ({
  default: uploadToCloudinaryMock,
}));

jest.unstable_mockModule('../../config/cloudinary.js', () => ({
  default: {
    uploader: {
      destroy: destroyCloudinaryMock,
    },
  },
}));

const { default: app } = await import('../../index.js');
const { default: Category } = await import('../../models/category.model.js');
const { default: Brand } = await import('../../models/brand.model.js');
const { default: SubCategory } = await import('../../models/subCategory.model.js');

describe('Catalog Integration Endpoints (/categories & /brands)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
    uploadToCloudinaryMock.mockClear();
    destroyCloudinaryMock.mockClear();
  });

  // --------------------------------------------------------------------------
  // 1. Categories CRUD
  // --------------------------------------------------------------------------
  test('POST /categories -> blocks non-admin (403) and allows admin to create with image', async () => {
    const { token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const forbiddenRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${customerToken}`)
      .field('name', 'Electronics')
      .attach('image', PNG_BUFFER, 'cat.png');

    expect(forbiddenRes.status).toBe(403);

    const createRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Electronics')
      .field('description', 'Devices and gadgets')
      .attach('image', PNG_BUFFER, 'cat.png');

    expect(createRes.status).toBe(201);
    expect(createRes.body.category).toBeDefined();
    expect(createRes.body.category.name).toBe('Electronics');
    expect(uploadToCloudinaryMock).toHaveBeenCalledTimes(1);
  });

  test('GET /categories, GET /categories/:id, PATCH /categories/:id, DELETE /categories/:id', async () => {
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const created = await Category.create({
      name: 'Books',
      description: 'Printed books',
      image: { url: 'https://example.com/books.png', public_id: 'books_img_1' },
    });

    const listRes = await request(app).get('/categories');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.categories)).toBe(true);
    expect(listRes.body.categories.length).toBe(1);

    const getOneRes = await request(app).get(`/categories/${created._id}`);
    expect(getOneRes.status).toBe(200);
    expect(getOneRes.body.category.name).toBe('Books');

    const patchRes = await request(app)
      .patch(`/categories/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated books description' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.category.description).toBe('Updated books description');

    const delRes = await request(app)
      .delete(`/categories/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('books_img_1');
  });

  test('DELETE /categories/:id -> blocks deletion if subcategories exist (400)', async () => {
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const cat = await Category.create({
      name: 'Fashion',
      image: { url: 'https://example.com/fashion.png', public_id: 'fashion_img' },
    });

    await SubCategory.create({
      name: 'Men Wear',
      category: cat._id,
      image: {
        url: 'https://example.com/men-wear.png',
        public_id: 'men_wear_img',
      },
    });

    const res = await request(app)
      .delete(`/categories/${cat._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
  });

  test('GET /categories/:id -> returns 400 on invalid ObjectId and 404 when not found', async () => {
    const invalidRes = await request(app).get('/categories/not-an-object-id');
    expect(invalidRes.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app).get(`/categories/${missingId}`);
    expect(notFoundRes.status).toBe(404);
  });

  // --------------------------------------------------------------------------
  // 2. Brands CRUD
  // --------------------------------------------------------------------------
  test('POST / GET / PATCH / DELETE /brands -> full brand lifecycle', async () => {
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const createRes = await request(app)
      .post('/brands')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Samsung')
      .field('description', 'Consumer electronics brand')
      .attach('image', PNG_BUFFER, 'brand.png');

    expect(createRes.status).toBe(201);
    expect(createRes.body.brand.name).toBe('Samsung');

    const brandId = createRes.body.brand._id;

    const listRes = await request(app).get('/brands');
    expect(listRes.status).toBe(200);
    expect(listRes.body.brands.length).toBe(1);

    const getRes = await request(app).get(`/brands/${brandId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.brand.name).toBe('Samsung');

    const patchRes = await request(app)
      .patch(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Samsung Electronics' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.brand.name).toBe('Samsung Electronics');

    const delRes = await request(app)
      .delete(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);

    const brandInDb = await Brand.findById(brandId);
    expect(brandInDb).toBeNull();
  });

test('PATCH /categories/:id -> returns 409 on duplicate category name', async () => {
    const { token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );

    const cat1Res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Electronics Unique A')
      .attach('image', tinyPng, 'cat1.png');
    expect(cat1Res.status).toBe(201);

    const cat2Res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Accessories Unique B')
      .attach('image', tinyPng, 'cat2.png');
    expect(cat2Res.status).toBe(201);

    const cat2Id = cat2Res.body.category?._id || cat2Res.body.data?._id;
    const dupUpdateRes = await request(app)
      .patch(`/categories/${cat2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Electronics Unique A' });

    expect(dupUpdateRes.status).toBe(409);
  });
});