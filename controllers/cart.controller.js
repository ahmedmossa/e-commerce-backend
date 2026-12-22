/**
 * ============================================================================
 * File: controllers/cart.controller.js
 * Track: Track 06 - Cart
 * Owner: Rahma Shoaib
 * Description: Handles cart operations including adding, updating, removing
 *              items, applying coupons, and managing product stock.
 * ============================================================================
 */
import mongoose from "mongoose";
import Cart from "../models/Cart.model.js";
import Product from "../models/Product.model.js";
import ApiError from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const COUPONS = {
  SAVE10: { discountType: "percentage", discountValue: 10 },
  SAVE20: { discountType: "percentage", discountValue: 20 },
  SAVE50: { discountType: "percentage", discountValue: 50 },
  SAVE80: { discountType: "percentage", discountValue: 80 },
  OFF50: { discountType: "fixed", discountValue: 50 },
};

const getEffectivePrice = (product) => {
  const basePrice = Number(product.price);
  const discountPrice = Number(product.discountPrice);

  if (
    product.discountPrice != null &&
    Number.isFinite(discountPrice) &&
    discountPrice > 0 &&
    Number.isFinite(basePrice) &&
    discountPrice < basePrice
  ) {
    return discountPrice;
  }

  return basePrice;
};

const getProductImage = (product) =>
  product.imageCover || product.images?.[0]?.url || "";

const sendCart = (res, cart, message, statusCode = 200) =>
  res.status(statusCode).json({
    success: true,
    message,
    cart,
  });

const parseQuantity = (value) => {
  const qty = Number(value);

  if (
    !Number.isSafeInteger(qty) ||
    qty < 1 ||
    String(value).trim() === ""
  ) {
    throw new ApiError(
      "Quantity must be a whole number of at least 1",
      400
    );
  }

  return qty;
};

const assertValidId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError("Invalid product ID", 400);
  }
};

let transactionsSupported = null;

const isUnsupportedTransactionError = (error) => {
  const message = String(error?.message || "");
  const causeMessage = String(error?.cause?.message || "");
  const originalMessage = String(error?.originalError?.message || "");
  return (
    error?.code === 20 ||
    error?.cause?.code === 20 ||
    error?.originalError?.code === 20 ||
    message.includes(
      "Transaction numbers are only allowed on a replica set member or mongos"
    ) ||
    causeMessage.includes(
      "Transaction numbers are only allowed on a replica set member or mongos"
    ) ||
    originalMessage.includes(
      "Transaction numbers are only allowed on a replica set member or mongos"
    )
  );
};

const withTransaction = async (callback) => {
  if (transactionsSupported === false) {
    return callback(null);
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      result = await callback(session);
    });

    transactionsSupported = true;
    return result;
  } catch (error) {
    if (isUnsupportedTransactionError(error)) {
      transactionsSupported = false;
      return callback(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

const sessionOpts = (session) => (session ? { session } : {});

const getOrCreateCart = async (userId, session) => {
  return Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    {
      returnDocument: "after",
      upsert: true,
      ...sessionOpts(session),
    }
  );
};

const reserveStock = async (productId, qty, session) => {
  return Product.findOneAndUpdate(
    {
      _id: productId,
      isActive: true,
      stock: { $gte: qty },
    },
    {
      $inc: { stock: -qty },
    },
    {
      returnDocument: "after",
      ...sessionOpts(session),
    }
  );
};

const changeStock = async (productId, amount, session) => {
  return Product.updateOne(
    { _id: productId },
    { $inc: { stock: amount } },
    sessionOpts(session)
  );
};

const revalidateCoupon = (cart) => {
  const code = cart.coupon?.code;

  if (!code) return;

  if (cart.items.length === 0 || !Object.hasOwn(COUPONS, code)) {
    cart.coupon = undefined;
    return;
  }

  cart.coupon = {
    code,
    ...COUPONS[code],
  };
};

export const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);

  return sendCart(
    res,
    cart,
    "Cart fetched successfully"
  );
});

export const addItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;

  assertValidId(productId);

  const qty = parseQuantity(req.body.quantity ?? 1);

  const cart = await withTransaction(async (session) => {
    const product = await reserveStock(
      productId,
      qty,
      session
    );

    if (!product) {
      const existsQuery = Product.findById(productId);
      if (session) existsQuery.session(session);
      const exists = await existsQuery;

      if (!exists || !exists.isActive) {
        throw new ApiError(
          "Product not found or unavailable",
          404
        );
      }

      throw new ApiError(
        `Not enough stock. Only ${exists.stock} item(s) available`,
        400
      );
    }

    const userCart = await getOrCreateCart(
      req.user._id,
      session
    );

    const item = userCart.items.find(
      (i) => String(i.product) === String(productId)
    );

    if (item) {
      item.quantity += qty;
      item.price = getEffectivePrice(product);
      item.name = product.name;
      item.image = getProductImage(product);
    } else {
      userCart.items.push({
        product: product._id,
        name: product.name,
        image: getProductImage(product),
        price: getEffectivePrice(product),
        quantity: qty,
      });
    }

    revalidateCoupon(userCart);

    try {
      await userCart.save(sessionOpts(session));
    } catch (saveError) {
      if (!session) {
        await changeStock(productId, qty, null);
      }
      throw saveError;
    }

    return userCart;
  });

  return sendCart(
    res,
    cart,
    "Item added to cart",
    201
  );
});

export const updateItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;

  assertValidId(productId);

  const qty = parseQuantity(req.body.quantity);

  const cart = await withTransaction(async (session) => {
    const cartQuery = Cart.findOne({
      user: req.user._id,
    });
    if (session) cartQuery.session(session);
    const userCart = await cartQuery;

    if (!userCart) {
      throw new ApiError("Cart not found", 404);
    }

    const item = userCart.items.find(
      (i) => String(i.product) === String(productId)
    );

    if (!item) {
      throw new ApiError("Item not found in cart", 404);
    }

    const diff = qty - item.quantity;

    let reservedProduct = null;

    if (diff > 0) {
      reservedProduct = await reserveStock(
        productId,
        diff,
        session
      );

      if (!reservedProduct) {
        const existsQuery = Product.findById(productId);
        if (session) existsQuery.session(session);
        const exists = await existsQuery;

        if (!exists || !exists.isActive) {
          throw new ApiError(
            "Product not found or unavailable",
            404
          );
        }

        throw new ApiError(
          `Not enough stock. Only ${Number(exists.stock) || 0} item(s) available`,
          400
        );
      }
    } else if (diff < 0) {
      await changeStock(
        productId,
        -diff,
        session
      );
    }

    let productDoc = reservedProduct;
    if (!productDoc) {
      const productQuery = Product.findById(productId);
      if (session) productQuery.session(session);
      productDoc = await productQuery;

      if (!productDoc || !productDoc.isActive) {
        throw new ApiError(
          "Product not found or unavailable",
          404
        );
      }
    }

    item.quantity = qty;
    item.price = getEffectivePrice(productDoc);
    item.name = productDoc.name;
    item.image = getProductImage(productDoc);

    await userCart.save(sessionOpts(session));

    return userCart;
  });

  return sendCart(
    res,
    cart,
    "Cart updated successfully"
  );
});

export const removeItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  assertValidId(productId);

  const cart = await withTransaction(async (session) => {
    const cartQuery = Cart.findOne({
      user: req.user._id,
    });
    if (session) cartQuery.session(session);
    const userCart = await cartQuery;

    if (!userCart) {
      throw new ApiError("Cart not found", 404);
    }

    const index = userCart.items.findIndex(
      (i) => String(i.product) === String(productId)
    );

    if (index === -1) {
      throw new ApiError("Item not found in cart", 404);
    }

    const [removed] = userCart.items.splice(index, 1);

    revalidateCoupon(userCart);

    await userCart.save(sessionOpts(session));

    await changeStock(
      productId,
      removed.quantity,
      session
    );

    return userCart;
  });

  return sendCart(
    res,
    cart,
    "Item removed from cart"
  );
});

export const applyCoupon = asyncHandler(async (req, res) => {
  const bodyKeys = Object.keys(req.body || {});
  const extraKeys = bodyKeys.filter((k) => k !== "code");
  if (extraKeys.length > 0) {
    throw new ApiError(
      `Unknown fields are not allowed: ${extraKeys.join(", ")}`,
      400
    );
  }

  const code = String(req.body.code || "")
    .trim()
    .toUpperCase();

  if (!code) {
    throw new ApiError(
      "Coupon code is required",
      400
    );
  }

  if (!Object.hasOwn(COUPONS, code)) {
    throw new ApiError(
      "Invalid coupon code",
      400
    );
  }

  const cart = await Cart.findOne({
    user: req.user._id,
  });

  if (!cart || cart.items.length === 0) {
    throw new ApiError("Cart is empty", 400);
  }

  cart.coupon = {
    code,
    ...COUPONS[code],
  };

  await cart.save();

  return sendCart(
    res,
    cart,
    "Coupon applied successfully"
  );
});

export const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({
    user: req.user._id,
  });

  if (!cart) {
    throw new ApiError("Cart not found", 404);
  }

  if (cart.coupon?.code) {
    cart.coupon = undefined;
    await cart.save();
  }

  return sendCart(
    res,
    cart,
    "Coupon removed successfully"
  );
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await withTransaction(async (session) => {
    const cartQuery = Cart.findOne({
      user: req.user._id,
    });
    if (session) cartQuery.session(session);
    const userCart = await cartQuery;

    if (!userCart) {
      throw new ApiError("Cart not found", 404);
    }

    const items = userCart.items.map((item) => ({
      product: item.product,
      quantity: item.quantity,
    }));

    userCart.items = [];
    userCart.coupon = undefined;

    await userCart.save(sessionOpts(session));

    for (const item of items) {
      if (item.product && Number.isSafeInteger(item.quantity) && item.quantity > 0) {
        await changeStock(
          item.product,
          item.quantity,
          session
        );
      }
    }

    return userCart;
  });

  return sendCart(
    res,
    cart,
    "Cart cleared successfully"
  );
});