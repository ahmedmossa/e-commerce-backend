import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import connectDB, { disconnectDB } from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const cloudinaryDestroyMock = jest.fn().mockResolvedValue({ result: 'ok' });
const uploadToCloudinaryMock = jest.fn();

jest.unstable_mockModule('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      destroy: cloudinaryDestroyMock,
      upload_stream: jest.fn(),
    },
  },
}));

jest.unstable_mockModule('../../utils/cloudinaryUpload.js', () => ({
  default: uploadToCloudinaryMock,
}));

const { default: app } = await import('../../index.js');
const { default: Product } = await import('../../models/Product.model.js');
const { default: Category } = await import('../../models/category.model.js');
const { default: Brand } = await import('../../models/brand.model.js');

const createCatalogPrerequisites = async () => {
  const category = await Category.create({
    name: 'Electronics',
    description: 'Electronic devices',
    image: { url: 'https://example.com/cat.png', public_id: 'cat_pid_1' },
  });

  const brand = await Brand.create({
    name: 'Sony',
    description: 'Sony brand',
    image: { url: 'https://example.com/brand.png', public_id: 'brand_pid_1' },
  });

  return { category, brand };
};

describe('Products & Reviews Integration Endpoints (/products)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
    cloudinaryDestroyMock.mockClear();
    uploadToCloudinaryMock.mockReset();
  });

  afterAll(async () => {
    if (typeof disconnectDB === 'function') {
      await disconnectDB();
    } else if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  });

  test('GET /products & GET /products/search & GET /products/:id -> public read, filtering & active search', async () => {
    const { category, brand } = await createCatalogPrerequisites();
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });

    const activeProduct = await Product.create({
      name: 'Wireless Noise Cancelling Headphones',
      description: 'High quality over-ear headphones with active noise cancellation',
      shortDescription: 'ANC wireless headphones',
      price: 2500,
      discountPrice: 2000,
      stock: 15,
      imageCover: 'https://example.com/cover.jpg',
      images: [{ public_id: 'prod_img_1', url: 'https://example.com/img1.jpg' }],
      category: category._id,
      brand: brand._id,
      tags: ['audio', 'headphones', 'anc'],
      isActive: true,
      createdBy: admin._id,
    });

    await Product.create({
      name: 'Inactive Headphones Model',
      description: 'Inactive headphones that should not appear in /products/search',
      price: 500,
      stock: 5,
      imageCover: 'https://example.com/inactive.jpg',
      category: category._id,
      isActive: false,
      createdBy: admin._id,
    });

    const listRes = await request(app).get('/products?price[gte]=1000&price[lte]=3000');
    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.data.some((p) => p._id === activeProduct._id.toString())).toBe(true);

    const searchRes = await request(app).get('/products/search?keyword=Headphones');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.success).toBe(true);
    expect(searchRes.body.results).toBe(1);
    expect(searchRes.body.data[0]._id).toBe(activeProduct._id.toString());

    const detailRes = await request(app).get(`/products/${activeProduct._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.success).toBe(true);
    expect(detailRes.body.data.name).toBe('Wireless Noise Cancelling Headphones');

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app).get(`/products/${missingId}`);
    expect(notFoundRes.status).toBe(404);
  });

  test('POST /products -> rejects spoofed image content (400) and non-existent category reference (404)', async () => {
    const { token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const fakeCategoryId = new mongoose.Types.ObjectId().toString();

    const spoofedRes = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Spoofed Product')
      .field('description', 'Spoofed binary content should be rejected')
      .field('price', '1000')
      .field('stock', '5')
      .field('category', fakeCategoryId)
      .attach('imageCover', Buffer.from('not-a-real-png'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });

    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.success).toBe(false);

    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/products/covers/temp.png',
      public_id: 'products/covers/temp',
    });

    const missingCategoryRes = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Orphan Ref Product')
      .field('description', 'Should fail if category does not exist')
      .field('price', '1000')
      .field('stock', '5')
      .field('category', fakeCategoryId)
      .attach('imageCover', PNG_BUFFER, 'cover.png');

    expect([400, 404]).toContain(missingCategoryRes.status);
  });

  test('POST /products, PUT /products/update/:id, DELETE /products/:id -> multipart uploads, image cleanup, guards & slug sync', async () => {
    const { category, brand } = await createCatalogPrerequisites();
    const { token: customerToken } = await createAuthenticatedUser({ role: 'customer' });
    const { token: adminToken } = await createAuthenticatedUser({ role: 'admin' });

    const forbiddenRes = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: 'Unauthorized Product',
        description: 'Should be rejected for non-admin user',
        price: 500,
        stock: 5,
        imageCover: 'https://example.com/cover.jpg',
        category: category._id.toString(),
      });
    expect(forbiddenRes.status).toBe(403);

    const unknownFieldRes = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Smart 4K TV',
        description: 'Ultra HD smart television with HDR support',
        price: 12000,
        stock: 10,
        imageCover: 'https://example.com/tv-cover.jpg',
        category: category._id.toString(),
        unexpectedField: 'hack',
      });
    expect(unknownFieldRes.status).toBe(400);

    uploadToCloudinaryMock
      .mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/demo/image/upload/v1/products/covers/tv-cover.png',
        public_id: 'products/covers/tv-cover',
      })
      .mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/demo/image/upload/v1/products/gallery/tv-1.png',
        public_id: 'products/gallery/tv-1',
      });

    const createRes = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Smart 4K TV')
      .field('description', 'Ultra HD smart television with HDR support')
      .field('shortDescription', '4K Smart TV')
      .field('price', '12000')
      .field('discountPrice', '10500')
      .field('stock', '10')
      .field('category', category._id.toString())
      .field('brand', brand._id.toString())
      .field('tags', 'tv,4k,hdr')
      .attach('imageCover', PNG_BUFFER, 'cover.png')
      .attach('images', PNG_BUFFER, 'gallery1.png');

    expect(createRes.status).toBe(201);
    const productId = createRes.body.data._id;
    expect(createRes.body.data.slug).toBe('smart-4k-tv');
    expect(createRes.body.data.tags).toEqual(['tv', '4k', 'hdr']);
    expect(createRes.body.data.images).toHaveLength(1);

    const invalidDiscountRes = await request(app)
      .put(`/products/update/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ discountPrice: 13000 });
    expect(invalidDiscountRes.status).toBe(400);

    uploadToCloudinaryMock.mockResolvedValueOnce({
      url: 'https://res.cloudinary.com/demo/image/upload/v2/products/covers/tv-cover-v2.png',
      public_id: 'products/covers/tv-cover-v2',
    });

    const updateRes = await request(app)
      .put(`/products/update/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Smart 8K OLED TV')
      .field('price', '11000')
      .field('stock', '8')
      .field('sold', '999')
      .field('averageRating', '5')
      .field('removeImages', 'products/gallery/tv-1')
      .attach('imageCover', PNG_BUFFER, 'cover-v2.png');

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Smart 8K OLED TV');
    expect(updateRes.body.data.slug).toBe('smart-8k-oled-tv');
    expect(updateRes.body.data.price).toBe(11000);
    expect(updateRes.body.data.stock).toBe(8);
    expect(updateRes.body.data.sold).toBe(0);
    expect(updateRes.body.data.averageRating).toBe(0);
    expect(updateRes.body.data.images).toHaveLength(0);
    expect(cloudinaryDestroyMock).toHaveBeenCalledWith('products/gallery/tv-1');
    expect(cloudinaryDestroyMock).toHaveBeenCalledWith('products/covers/tv-cover');

    const deleteRes = await request(app)
      .delete(`/products/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(204);
    expect(cloudinaryDestroyMock).toHaveBeenCalledWith('products/covers/tv-cover-v2');

    const deletedDoc = await Product.findById(productId);
    expect(deletedDoc).toBeNull();
  });

  test('Reviews nested endpoints -> create, duplicate guard, product mismatch guard, owner update/delete & rating recalculation', async () => {
    const { category } = await createCatalogPrerequisites();
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { token: userAToken } = await createAuthenticatedUser({ role: 'customer' });
    const { token: userBToken } = await createAuthenticatedUser({ role: 'customer' });

    const product = await Product.create({
      name: 'Mechanical Keyboard',
      description: 'Tactile mechanical keyboard for developers',
      price: 1500,
      stock: 20,
      imageCover: 'https://example.com/kb.jpg',
      category: category._id,
      isActive: true,
      createdBy: admin._id,
    });

    const otherProduct = await Product.create({
      name: 'Wireless Mouse',
      description: 'Ergonomic wireless mouse for developers',
      price: 800,
      stock: 15,
      imageCover: 'https://example.com/mouse.jpg',
      category: category._id,
      isActive: true,
      createdBy: admin._id,
    });

    const createReviewRes = await request(app)
      .post(`/products/${product._id}/reviews`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        rating: 5,
        comment: 'Great typing feel and build quality',
      });

    expect(createReviewRes.status).toBe(201);
    const reviewId = createReviewRes.body.data._id;

    const mismatchRes = await request(app).get(
      `/products/${otherProduct._id}/reviews/${reviewId}`
    );
    expect(mismatchRes.status).toBe(404);

    const dupReviewRes = await request(app)
      .post(`/products/${product._id}/reviews`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        rating: 4,
        comment: 'Second review attempt',
      });
    expect(dupReviewRes.status).toBe(400);

    const forbiddenPatchRes = await request(app)
      .patch(`/products/${product._id}/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ rating: 1 });
    expect(forbiddenPatchRes.status).toBe(403);

    const patchReviewRes = await request(app)
      .patch(`/products/${product._id}/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ rating: 3, comment: 'Good after extended use' });
    expect(patchReviewRes.status).toBe(200);

    let updatedProduct = await Product.findById(product._id);
    expect(updatedProduct.numReviews).toBe(1);
    expect(updatedProduct.averageRating).toBe(3);

    const secondReviewRes = await request(app)
      .post(`/products/${product._id}/reviews`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ rating: 5, comment: 'Excellent switches' });
    expect(secondReviewRes.status).toBe(201);
    const secondReviewId = secondReviewRes.body.data._id;

    updatedProduct = await Product.findById(product._id);
    expect(updatedProduct.numReviews).toBe(2);
    expect(updatedProduct.averageRating).toBe(4);

    const ownerDeleteRes = await request(app)
      .delete(`/products/${product._id}/reviews/${secondReviewId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(ownerDeleteRes.status).toBe(200);

    updatedProduct = await Product.findById(product._id);
    expect(updatedProduct.numReviews).toBe(1);
    expect(updatedProduct.averageRating).toBe(3);
  });
});