/**
 * ============================================================================
 * File: models/Cart.model.js
 * Track: Track 06 - Cart
 * Owner: Rahma Shoaib
 * Description: Defines the Cart and CartItem schemas, including product
 *              details, coupon data, and calculated cart totals.
 * ============================================================================
 */
import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    name: { type: String, required: true, trim: true },
    image: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    quantity: {
      type: Number,
      required: true,
      min: [1, "Quantity must be at least 1"],
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be an integer",
      },
      default: 1,
    },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
    },
    items: { type: [cartItemSchema], default: [] },
    coupon: {
      type: new mongoose.Schema(
        {
          code: { type: String, uppercase: true, trim: true },
          discountType: {
            type: String,
            enum: ["percentage", "fixed"],
          },
          discountValue: {
            type: Number,
            min: 0,
          },
        },
        { _id: false }
      ),
      default: undefined,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

cartSchema.pre("validate", function () {
  const coupon = this.coupon;
  if (!coupon) return;

  const hasCouponData =
    Boolean(coupon.code) ||
    Boolean(coupon.discountType) ||
    coupon.discountValue != null;

  if (!hasCouponData) {
    this.coupon = undefined;
    return;
  }

  if (!coupon.code || !coupon.discountType || coupon.discountValue == null) {
    this.invalidate(
      "coupon",
      "Coupon code, discount type, and discount value are required together"
    );
    return;
  }

  if (coupon.discountValue != null) {
    const numericDiscount = Number(coupon.discountValue);
    if (!Number.isFinite(numericDiscount) || numericDiscount < 0) {
      this.invalidate(
        "coupon.discountValue",
        "Discount value must be a non-negative number"
      );
      return;
    }

    if (coupon.discountType === "percentage" && numericDiscount > 100) {
      this.invalidate(
        "coupon.discountValue",
        "Percentage discount cannot exceed 100"
      );
      return;
    }
  }
});


cartSchema.virtual("subtotal").get(function () {
  const raw = this.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  return Math.round(raw * 100) / 100;
});

cartSchema.virtual("discountAmount").get(function () {
  if (!this.coupon || !this.coupon.code) return 0;

  const subtotal = this.subtotal;
  let discount = 0;

  if (this.coupon.discountType === "percentage") {
    discount = (subtotal * this.coupon.discountValue) / 100;
  } else if (this.coupon.discountType === "fixed") {
    discount = this.coupon.discountValue;
  }

  discount = Math.min(discount, subtotal);
  return Math.round(discount * 100) / 100;
});

cartSchema.virtual("total").get(function () {
  const total = this.subtotal - this.discountAmount;
  return Math.max(Math.round(total * 100) / 100, 0);
});

cartSchema.virtual("itemCount").get(function () {
  return this.items.reduce((count, item) => count + item.quantity, 0);
});

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;
