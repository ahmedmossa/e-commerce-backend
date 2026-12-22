// Import mongoose
import mongoose from 'mongoose';
// Create wishlist schema
const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    products: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
      },
    ],
  },
  { timestamps: true }
);

wishlistSchema.pre(/^find/, function () {
  if (!this.getOptions?.().skipPopulate) {
    this.populate('products');
  }
});
// Create wishlist model
const Wishlist = mongoose.model('Wishlist', wishlistSchema);
// Export wishlist model
export default Wishlist;
