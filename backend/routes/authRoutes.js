const express = require('express');
const { signup, login, me } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { required } = require('../middleware/validate');

const router = express.Router();

router.post('/signup', required(['name', 'email', 'password']), signup);
router.post('/login', required(['email', 'password']), login);
router.get('/me', authenticate, me);

module.exports = router;
