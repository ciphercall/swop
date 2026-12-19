const express = require('express');

const router = express.Router();

const userController = require('../../../controllers/web/v2/userController');

router.route('/:address').get(userController.userInfos);
router.route('/create').post(userController.createUser);
router.route('/createSocial').post(userController.createSocial);
router.route('/addSocial').post(userController.addSocial);
router.route('/media').post(userController.fetchMedia);
router.route('/delete').post(userController.deleteUser);
module.exports = router;
