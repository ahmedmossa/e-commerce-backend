import mongoose from 'mongoose';
import slugify from 'slugify';

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [3, 'Product name must be at least 3 characters'],
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },

    slug: {
      type: String,
      lowercase: true,
    },

    description: {
      type: String,
      required: [true, 'Product description is required'],
      minlength: [10, 'Description must be at least 10 characters'],
    },

    shortDescription: {
      type: String,
      trim: true,
    },

    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: [0, 'Price cannot be negative'],
    },

    discountPrice: {
      type: Number,
      min: [0, 'Discounted price cannot be negative'],
      validate: {
        validator: function (val) {
          if (val == null || typeof this.get === 'function') return true;
          return val < this.price;
        },
        message: 'Discount price must be lower than regular price',
      },
    },

    stock: {
      type: Number,
      required: [true, 'Product stock is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },

    sold: {
      type: Number,
      default: 0,
    },

    imageCover: {
      type: String,
      required: [true, 'Product cover image is required'],
    },

    images: [
      {
        public_id: {
          type: String,
          required: [true, 'Image public ID is required'],
        },
        url: {
          type: String,
          required: [true, 'Image URL is required'],
        },
      },
    ],

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required'],
    },

    subcategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubCategory',
    },

    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
    },

    ratingsAverage: {
      type: Number,
      min: [0, 'Rating cannot be less than 0'],
      max: [5, 'Rating cannot exceed 5'],
      default: 0,
    },

    ratingsQuantity: {
      type: Number,
      default: 0,
    },

    tags: [String],

    featured: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

productSchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
  next();
});

productSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate();
  if (!update) return next();

  const name = update.name ?? update.$set?.name;
  if (name) {
    const slug = slugify(name, { lower: true, strict: true });
    if (update.$set) {
      update.$set.slug = slug;
    } else {
      update.slug = slug;
    }
  }
  next();
});

productSchema.statics.calcAverageRating = async function (productId) {
  const Review = mongoose.model('Review');
  const objectId =
    typeof productId === 'string'
      ? new mongoose.Types.ObjectId(productId)
      : productId;

  const stats = await Review.aggregate([
    { $match: { product: objectId } },
    {
      $group: {
        _id: '$product',
        nRating: { $sum: 1 },
        avgRating: { $avg: '$rating' },
      },
    },
  ]);

  if (stats.length > 0) {
    const avg = Math.min(5, Math.max(0, Math.round(stats[0].avgRating * 10) / 10));
    await this.findByIdAndUpdate(productId, {
      ratingsQuantity: stats[0].nRating,
      ratingsAverage: avg,
    });
  } else {
    await this.findByIdAndUpdate(productId, {
      ratingsQuantity: 0,
      ratingsAverage: 0,
    });
  }
};

productSchema.index({ price: 1, ratingsAverage: -1 });

const Product = mongoose.model('Product', productSchema);

export default Product;
