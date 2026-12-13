const router = require('express').Router();
const c = require('../controllers/userController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/me', c.getProfile);
router.patch('/me', c.updateProfile);
router.patch('/me/password', c.changePassword);
router.get('/me/dashboard', c.getDashboard);

module.exports = router;
