const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { required } = require('../middleware/validate');
const controller = require('../controllers/notificationController');

const router = express.Router();

router.use(authenticate);
router.get('/', controller.listNotifications);
router.post('/', authorize('admin', 'faculty', 'club_head'), required(['title', 'message']), controller.create);
router.put('/:id/read', controller.markRead);
router.delete('/:id', authorize('admin'), controller.remove);

module.exports = router;
