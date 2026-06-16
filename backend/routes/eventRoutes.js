const express = require('express');
const upload = require('../middleware/upload');
const { authenticate, authorize } = require('../middleware/auth');
const { required } = require('../middleware/validate');
const controller = require('../controllers/eventController');

const router = express.Router();
const eventUpload = (req, res, next) => {
  req.uploadType = 'events';
  next();
};

router.get('/', authenticate, controller.list);
router.post(
  '/',
  authenticate,
  authorize('club_head', 'faculty', 'admin'),
  eventUpload,
  upload.single('banner'),
  required(['club_id', 'title', 'description', 'venue', 'category', 'event_date', 'start_time', 'end_time', 'max_participants']),
  controller.create
);
router.put('/:id', authenticate, authorize('club_head', 'faculty', 'admin'), eventUpload, upload.single('banner'), controller.update);
router.delete('/:id', authenticate, authorize('club_head', 'faculty', 'admin'), controller.remove);
router.post('/:id/approve', authenticate, authorize('admin', 'faculty'), required(['status']), controller.approve);
router.post('/:id/register', authenticate, authorize('student', 'club_head', 'faculty', 'admin'), controller.register);
router.get('/my/registrations', authenticate, controller.myRegistrations);
router.get('/:id/registrations', authenticate, authorize('admin', 'faculty', 'club_head'), controller.registrations);
router.put('/registrations/:registrationId', authenticate, authorize('admin', 'faculty', 'club_head'), required(['status']), controller.updateRegistration);

module.exports = router;
