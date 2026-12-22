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
    uploadToCloudinaryMock.mockResolvedValue({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/test-image.png',
      public_id: 'test_public_id_123',
    });
  });

  // --------------------------------------------------------------------------
  // 1. Categories CRUD & Validation / Cleanup
  // --------------------------------------------------------------------------
  test('POST /categories -> blocks non-admin (403), validates missing fields/invalid image (400), and allows admin create', async () => {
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

    // Missing image -> 400
    const missingImageRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Electronics');
    expect(missingImageRes.status).toBe(400);

    // Missing name -> 400
    const missingNameRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', PNG_BUFFER, 'cat.png');
    expect(missingNameRes.status).toBe(400);

    // Spoofed file content with image/png mime -> rejected by validateImageContent (400)
    const fakeImageBuffer = Buffer.from('not-a-real-png-file-content');
    const invalidContentRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Spoofed Category')
      .attach('image', fakeImageBuffer, {
        filename: 'fake.png',
        contentType: 'image/png',
      });
      
    expect(invalidContentRes.status).toBe(400);
    expect(invalidContentRes.body.success).toBe(false);

    const createRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', '  Electronics  ')
      .field('description', 'Devices and gadgets')
      .attach('image', PNG_BUFFER, 'cat.png');

    expect(createRes.status).toBe(201);
    expect(createRes.body.category).toBeDefined();
    expect(createRes.body.category.name).toBe('Electronics');
    expect(uploadToCloudinaryMock).toHaveBeenCalledTimes(1);
  });

  test('GET /categories, GET /categories/:id, PATCH /categories/:id (with image replacement), DELETE /categories/:id', async () => {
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

    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v2/books-new.png',
      public_id: 'books_img_2',
    });

    const patchRes = await request(app)
      .patch(`/categories/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('description', 'Updated books description')
      .attach('image', PNG_BUFFER, 'books-new.png');

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.category.description).toBe('Updated books description');
    expect(patchRes.body.category.image.public_id).toBe('books_img_2');
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('books_img_1');

    const delRes = await request(app)
      .delete(`/categories/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('books_img_2');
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

  test('POST & PATCH /categories -> returns 409 on duplicate category name and cleans up orphan Cloudinary upload', async () => {
    const { token: adminToken } = await createAuthenticatedUser({ role: 'admin' });

    const cat1Res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Electronics Unique A')
      .attach('image', PNG_BUFFER, 'cat1.png');
    expect(cat1Res.status).toBe(201);

    // Duplicate on create -> 409 + Cloudinary cleanup
    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/orphan-cat.png',
      public_id: 'orphan_cat_public_id',
    });

    const dupCreateRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Electronics Unique A')
      .attach('image', PNG_BUFFER, 'dup-cat.png');
    expect(dupCreateRes.status).toBe(409);
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('orphan_cat_public_id');

    const cat2Res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Accessories Unique B')
      .attach('image', PNG_BUFFER, 'cat2.png');
    expect(cat2Res.status).toBe(201);

    const cat2Id = cat2Res.body.category?._id || cat2Res.body.data?._id;
    const dupUpdateRes = await request(app)
      .patch(`/categories/${cat2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Electronics Unique A' });

    expect(dupUpdateRes.status).toBe(409);
  });

  // --------------------------------------------------------------------------
  // 2. Brands CRUD & Validation / Cleanup
  // --------------------------------------------------------------------------
  test('POST / GET / PATCH / DELETE /brands -> full brand lifecycle, guards, 409 & image cleanup', async () => {
    const { token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const forbiddenCreate = await request(app)
      .post('/brands')
      .set('Authorization', `Bearer ${customerToken}`)
      .field('name', 'Samsung')
      .attach('image', PNG_BUFFER, 'brand.png');
    expect(forbiddenCreate.status).toBe(403);

    const invalidGet = await request(app).get('/brands/invalid-brand-id');
    expect(invalidGet.status).toBe(400);

    const missingBrand = await request(app).get(
      `/brands/${new mongoose.Types.ObjectId().toString()}`
    );
    expect(missingBrand.status).toBe(404);

    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/samsung-1.png',
      public_id: 'samsung_img_1',
    });

    const createRes = await request(app)
      .post('/brands')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', '  Samsung  ')
      .field('description', 'Consumer electronics brand')
      .attach('image', PNG_BUFFER, 'brand.png');

    expect(createRes.status).toBe(201);
    expect(createRes.body.brand.name).toBe('Samsung');

    const brandId = createRes.body.brand._id;

    // Duplicate brand name on create -> 409 + Cloudinary cleanup
    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/orphan-brand.png',
      public_id: 'orphan_brand_public_id',
    });

    const dupBrandRes = await request(app)
      .post('/brands')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Samsung')
      .attach('image', PNG_BUFFER, 'dup-brand.png');
    expect(dupBrandRes.status).toBe(409);
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('orphan_brand_public_id');

    const listRes = await request(app).get('/brands');
    expect(listRes.status).toBe(200);
    expect(listRes.body.brands.length).toBe(1);

    const getRes = await request(app).get(`/brands/${brandId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.brand.name).toBe('Samsung');

    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v2/samsung-2.png',
      public_id: 'samsung_img_2',
    });

    const patchRes = await request(app)
      .patch(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Samsung Electronics')
      .attach('image', PNG_BUFFER, 'brand-new.png');

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.brand.name).toBe('Samsung Electronics');
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('samsung_img_1');

    const delRes = await request(app)
      .delete(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);
    expect(destroyCloudinaryMock).toHaveBeenCalledWith('samsung_img_2');

    const brandInDb = await Brand.findById(brandId);
    expect(brandInDb).toBeNull();
  });
});