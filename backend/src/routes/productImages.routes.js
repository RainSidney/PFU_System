import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadImages } from '../middleware/upload.js';
import { imageOrderSchema } from '../validators/productImage.validator.js';
import {
  listImages,
  addImages,
  reorderImages,
  setImageColor,
  deleteImage,
  cleanupFilesOnProductDelete,
} from '../controllers/productImages.controller.js';

// Mounted at /api/products, ABOVE your existing products router. Staff and admin can manage images.
const router = Router();

router.get('/:id/images', verifyToken, listImages);
router.post('/:id/images', verifyToken, uploadImages, addImages);
router.put('/:id/images/order', verifyToken, validate(imageOrderSchema), reorderImages);
router.patch('/:id/images/:imageId', verifyToken, setImageColor);
router.delete('/:id/images/:imageId', verifyToken, deleteImage);

// Not a response: it only prepares file cleanup, then lets your existing delete route run
router.delete('/:id', verifyToken, cleanupFilesOnProductDelete);

export default router;
