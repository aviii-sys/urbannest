const router = require('express').Router();
const c = require('../controllers/propertyController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { propertyImages } = require('../middleware/upload');
const { sanitizeRequest } = require('../middleware/sanitize');

const sellerOnly = [protect, authorize('seller')];

// Public
router.get('/', c.listProperties);
router.get('/summary', c.getSummary);
router.get('/meta', c.getMeta);

// Seller (must come before /:id)
router.get('/mine', ...sellerOnly, c.getMyProperties);
router.get('/mine/:id', ...sellerOnly, c.getMyProperty);
router.post('/', ...sellerOnly, ...propertyImages, sanitizeRequest, c.createProperty);
router.patch('/:id', ...sellerOnly, ...propertyImages, sanitizeRequest, c.updateProperty);
router.patch('/:id/status', ...sellerOnly, c.updatePropertyStatus);
router.delete('/:id', ...sellerOnly, c.deleteProperty);

// Public detail (owners/admins can also see unpublished listings)
router.get('/:id', optionalAuth, c.getProperty);

module.exports = router;
