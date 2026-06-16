const express = require('express');
const upload = require('../middleware/upload');
const { authenticate, authorize } = require('../middleware/auth');
const { required } = require('../middleware/validate');
const controller = require('../controllers/clubController');

const router = express.Router();
const clubUpload = (req, res, next) => {
  req.uploadType = 'clubs';
  next();
};

router.get('/', authenticate, controller.list);
router.post('/', authenticate, authorize('admin', 'faculty'), clubUpload, upload.single('logo'), required(['name', 'description']), controller.create);
router.put('/:id', authenticate, authorize('admin', 'faculty'), clubUpload, upload.single('logo'), controller.update);
router.delete('/:id', authenticate, authorize('admin'), controller.remove);
router.post('/:id/join', authenticate, authorize('student', 'club_head', 'faculty', 'admin'), controller.join);
router.get('/:id/members', authenticate, authorize('admin', 'faculty', 'club_head'), controller.members);
router.put('/:id/members/:memberId', authenticate, authorize('admin', 'faculty', 'club_head'), controller.updateMember);
router.post('/:id/heads', authenticate, authorize('admin', 'faculty'), required(['user_id']), controller.assignHead);

module.exports = router;
