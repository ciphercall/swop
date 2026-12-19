const express = require('express');

const router = express.Router();

const feedController = require('../../../controllers/web/v1/feed');

const { verifyApp } = require('../../../middlewares/auth');

router.route('/').post(verifyApp, feedController.getFeedDesktop);

// router
//   .route('/withoutPopulate/:micrositeId')
//   .get(verifyApp, micrositeController.getWithoutPopulateMicrositeDetailsById);

//   router
//   .route('/getPeerData')
//   .post(verifyApp, micrositeController.getPeerData);

module.exports = router;
