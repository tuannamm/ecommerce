import express from 'express';
import { asyncHandler, authentication } from '../../auth';
import { ProductController } from '../../controllers';

const router = express.Router();

// public: must stay above authentication
router.get('/search{/:keySearch}', asyncHandler(ProductController.searchProducts));
router.get('', asyncHandler(ProductController.findAllProducts));
router.get('/:id', asyncHandler(ProductController.findOneProduct));

router.use(authentication);

router.post('', asyncHandler(ProductController.createProduct));
router.patch('/:productId', asyncHandler(ProductController.updateProduct));
router.post('/publish/:id', asyncHandler(ProductController.publishProductByShop));
router.post('/unpublish/:id', asyncHandler(ProductController.unPublishProductByShop));

router.get('/drafts/all', asyncHandler(ProductController.getAllDraftsForShop));
router.get('/published/all', asyncHandler(ProductController.getAllPublishedForShop));

export default router;
