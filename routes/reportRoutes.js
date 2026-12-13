const router = require('express').Router();
const c = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

router.get('/reasons', c.getReasons);
router.post('/', protect, authorize('buyer'), c.createReport);
router.get('/mine', protect, authorize('buyer'), c.getMyReports);

module.exports = router;
