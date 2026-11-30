import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { categorySchema } from '../validators/category.validator.js';
import { createCategory } from '../controllers/categoriesManage.controller.js';

// Only adds POST /api/categories. Your existing categories router keeps handling GET.
const router = Router();

router.post('/', verifyToken, validate(categorySchema), createCategory);

export default router;
