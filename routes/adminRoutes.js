const router = require('express').Router();
const c = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// Every admin route requires a logged-in, active administrator.
router.use(protect, authorize('admin'));

router.get('/stats', c.getStats);
router.get('/users', c.listUsers);
router.patch('/users/:id/status', c.updateUserStatus);
router.get('/properties', c.listProperties);
router.patch('/properties/:id/status', c.updatePropertyStatus);
router.get('/reports', c.listReports);
router.patch('/reports/:id', c.reviewReport);
router.get('/bookings', c.listBookings);

module.exports = router;
