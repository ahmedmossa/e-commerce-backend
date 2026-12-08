import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import connectDB from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

const cloudinaryDestroyMock = jest.fn().mockResolvedValue({ result: 'ok' });

jest.unstable_mockModule('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      destroy: cloudinaryDestroyMock,
      upload_stream: jest.fn(),
    },
  },
}));

const { default: app } = await import('../../index.js');
const { default: Product } = await import('../../models/Product.model.js');
const { default: Category } = await import('../../models/category.model.js');
const { default: Brand } = await import('../../models/brand.model.js');
const { default: Review } = await import('../../models/review.model.js');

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
  });

  test('GET /products & GET /products/search & GET /products/:id -> public read endpoints', async () => {
    const { category, brand } = await createCatalogPrerequisites();
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });

    const product = await Product.create({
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

    const listRes = await request(app).get('/products');
    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    expect(listRes.body.data.length).toBe(1);

    const searchRes = await request(app).get('/products/search?keyword=Headphones');
    expect(searchRes.status).toBe(200);

    const detailRes = await request(app).get(`/products/${product._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.success).toBe(true);
    expect(detailRes.body.data.name).toBe('Wireless Noise Cancelling Headphones');

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app).get(`/products/${missingId}`);
    expect(notFoundRes.status).toBe(404);
  });

  test('POST /products, PUT /products/update/:id, DELETE /products/:id -> admin lifecycle & slug generation/sync', async () => {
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

    const createRes = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Smart 4K TV',
        description: 'Ultra HD smart television with HDR support',
        shortDescription: '4K Smart TV',
        price: 12000,
        stock: 10,
        imageCover: 'https://example.com/tv-cover.jpg',
        images: [{ public_id: 'tv_img_1', url: 'https://example.com/tv1.jpg' }],
        category: category._id.toString(),
        brand: brand._id.toString(),
      });

    expect([200, 201]).toContain(createRes.status);
    const productId = createRes.body.data._id;
    expect(createRes.body.data.slug).toBe('smart-4k-tv');

    const updateRes = await request(app)
      .put(`/products/update/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Smart 8K OLED TV',
        price: 11000,
        stock: 8,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Smart 8K OLED TV');
    expect(updateRes.body.data.slug).toBe('smart-8k-oled-tv');
    expect(updateRes.body.data.price).toBe(11000);
    expect(updateRes.body.data.stock).toBe(8);

    const deleteRes = await request(app)
      .delete(`/products/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(204);

    const deletedDoc = await Product.findById(productId);
    expect(deletedDoc).toBeNull();
  });

test('DELETE /products/:productId/reviews/:rid -> deletes review and recalculates product rating', async () => {
    const { user: admin, token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const { token: customerToken } = await createAuthenticatedUser({ role: 'customer' });

    let category = await Category.findOne({ name: 'ReviewDeleteCategory' });
    if (!category) {
      category = await Category.create({
        name: 'ReviewDeleteCategory',
        image: { url: 'https://example.com/rev-cat.png', public_id: 'rev_cat_pid' },
      });
    }

    const product = await Product.create({
      name: 'Review Delete Product',
      description: 'Product used to verify review deletion recalculation',
      price: 500,
      stock: 15,
      imageCover: 'https://example.com/rev-prod.jpg',
      images: [{ public_id: 'rev_prod_1', url: 'https://example.com/rev-prod.jpg' }],
      category: category._id,
      isActive: true,
      createdBy: admin._id,
    });

    const addReviewRes = await request(app)
      .post(`/products/${product._id}/reviews`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 5, comment: 'Great quality product' });

    expect([200, 201]).toContain(addReviewRes.status);
    const reviewId =
      addReviewRes.body.data?._id ||
      addReviewRes.body.review?._id ||
      addReviewRes.body._id;

    expect(reviewId).toBeDefined();

    const deleteReviewRes = await request(app)
      .delete(`/products/${product._id}/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect([200, 204]).toContain(deleteReviewRes.status);

    const updatedProduct = await Product.findById(product._id);
    expect(updatedProduct.numReviews ?? 0).toBe(0);
    expect(updatedProduct.averageRating ?? 0).toBe(0);
  });


  test('Reviews nested endpoints -> POST & GET /products/:productId/reviews updates product ratings', async () => {
    const { category } = await createCatalogPrerequisites();
    const { user: author, token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });

    const product = await Product.create({
      name: 'Mechanical Keyboard',
      description: 'Tactile mechanical keyboard for developers',
      price: 1500,
      stock: 20,
      imageCover: 'https://example.com/kb.jpg',
      category: category._id,
      createdBy: author._id,
    });

    const createReviewRes = await request(app)
      .post(`/products/${product._id}/reviews`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        rating: 5,
        comment: 'Great typing feel and build quality',
      });

    expect([200, 201]).toContain(createReviewRes.status);
    expect(createReviewRes.body.success).toBe(true);

    const updatedProduct = await Product.findById(product._id);
    expect(updatedProduct.numReviews).toBe(1);
    expect(updatedProduct.averageRating).toBe(5);

    const listRes = await request(app).get(`/products/${product._id}/reviews`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(listRes.body.results).toBe(1);
  });
});