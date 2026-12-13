const router = require('express').Router();
const c = require('../controllers/favouriteController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('buyer'));
router.get('/', c.listFavourites);
router.get('/ids', c.favouriteIds);
router.post('/', c.addFavourite);
router.delete('/:propertyId', c.removeFavourite);

module.exports = router;
