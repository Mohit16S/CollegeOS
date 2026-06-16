const express = require('express');
const upload = require('../middleware/upload');
const { authenticate, authorize } = require('../middleware/auth');
const { required } = require('../middleware/validate');
const controller = require('../controllers/userController');

const router = express.Router();
const profileUpload = (req, res, next) => {
  req.uploadType = 'profiles';
  next();
};

router.use(authenticate);
router.get('/', authorize('admin'), controller.list);
router.post('/', authorize('admin'), required(['name', 'email']), controller.create);
router.put('/me', profileUpload, upload.single('avatar'), controller.updateProfile);
router.put('/:id', authorize('admin'), profileUpload, upload.single('avatar'), controller.updateProfile);
router.delete('/:id', authorize('admin'), controller.remove);

module.exports = router;
