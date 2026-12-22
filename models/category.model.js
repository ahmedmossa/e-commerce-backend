/**
 * ============================================================================
 * File: models/category.model.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Defines the Mongoose schema and model for product categories,
 *              including category name, description, and image metadata
 *              stored on Cloudinary.
 * ============================================================================
 */
import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique:true
    },

    description: {
      type: String,
      trim: true,
    },

    image: {
      url: {
        type: String,
        required: true,
        trim: true,
      },
      public_id: {
        type: String,
        required: true,
        trim: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

const Category = mongoose.model("Category", categorySchema);

export default Category;