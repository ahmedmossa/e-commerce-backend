/**
 * ============================================================================
 * File: models/subCategory.model.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Defines the Mongoose schema and model for product subcategories,
 *              including category references, uniqueness per category, and
 *              image metadata.
 * ============================================================================
 */
import mongoose from "mongoose";

const subCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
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

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

subCategorySchema.index(
  { category: 1, name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

const SubCategory = mongoose.model("SubCategory", subCategorySchema);
export default SubCategory;