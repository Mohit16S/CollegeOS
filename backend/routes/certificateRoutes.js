const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { required } = require('../middleware/validate');
const controller = require('../controllers/certificateController');

const router = express.Router();

router.get('/verify/:code', controller.verify);
router.use(authenticate);
router.get('/', controller.list);
router.post('/generate', required(['event_id']), controller.generate);
router.delete('/:id', authorize('admin'), controller.remove);

module.exports = router;
