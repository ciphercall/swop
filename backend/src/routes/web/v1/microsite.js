const express = require('express');

const router = express.Router();

const micrositeController = require('../../../controllers/web/v1/microsite');

const { verifyApp } = require('../../../middlewares/auth');

router.route('/:micrositeId').get(micrositeController.getMicrositeDetailsById);

router
  .route('/withoutPopulate/:micrositeId')
  .get(micrositeController.getWithoutPopulateMicrositeDetailsById);

router.route('/getPeerData').post(verifyApp, micrositeController.getPeerData);

module.exports = router;
