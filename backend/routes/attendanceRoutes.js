const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { required } = require('../middleware/validate');
const controller = require('../controllers/attendanceController');

const router = express.Router();

router.use(authenticate);
router.get('/', controller.list);
router.post('/', required(['event_id']), controller.mark);
router.get('/event/:eventId', authorize('admin', 'faculty', 'club_head'), controller.eventAttendance);

module.exports = router;
