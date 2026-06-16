const express = require('express');
const { authenticate } = require('../middleware/auth');
const { stats } = require('../controllers/dashboardController');

const router = express.Router();

router.get('/stats', authenticate, stats);

module.exports = router;
