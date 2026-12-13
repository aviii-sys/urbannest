const router = require('express').Router();
const c = require('../controllers/authController');
const { protect, optionalAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiters');

router.post('/register', authLimiter, c.register);
router.post('/login', authLimiter, c.login);
router.post('/logout', c.logout);
router.get('/me', protect, c.me);
router.get('/session', optionalAuth, c.session);

module.exports = router;
