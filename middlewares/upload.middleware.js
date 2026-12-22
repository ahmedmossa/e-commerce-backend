/**
 * ============================================================================
 * File: middlewares/upload.middleware.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Handles image uploads using Multer, including file type,
 *              file size, MIME type validation, and upload restrictions.
 * ============================================================================
 */
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import ApiError from "../utils/apiError.js";

const storage = multer.memoryStorage();

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const fileFilter = (req, file, cb) => {
  if (!allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      new ApiError("Only JPEG, PNG, and WebP images are allowed", 400),
      false
    );
  }

  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
});

const uploadMixOfImages = upload.fields([
  { name: "imageCover", maxCount: 1 },
  { name: "images", maxCount: 5 },
]);

const validateImageContent = async (req, res, next) => {
  try {
    const files = [
      ...(req.file ? [req.file] : []),
      ...Object.values(req.files || {}).flat(),
    ];

    for (const file of files) {
      const detectedType = await fileTypeFromBuffer(file.buffer);

      if (
        !detectedType ||
        !allowedMimeTypes.includes(detectedType.mime) ||
        detectedType.mime !== file.mimetype
      ) {
        return next(new ApiError("Invalid image content", 400));
      }

      file.detectedMimeType = detectedType.mime;

      await sharp(file.buffer).rotate().toBuffer();
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

export { validateImageContent, uploadMixOfImages };
export default upload;