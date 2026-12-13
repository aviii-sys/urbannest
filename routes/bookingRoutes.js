const router = require('express').Router();
const c = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.post('/', authorize('buyer'), c.createBooking);
router.get('/mine', authorize('buyer'), c.getMyBookings);
router.patch('/:id/cancel', authorize('buyer'), c.cancelBooking);
router.get('/received', authorize('seller'), c.getReceivedBookings);
router.patch('/:id/status', authorize('seller'), c.updateBookingStatus);

module.exports = router;
