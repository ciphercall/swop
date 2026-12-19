const express = require('express');

const router = express.Router();

const userController = require('../../../controllers/web/v1/user');
// const { verifyApp } = require('../../../middlewares/auth');

router.route('/').get(userController.userInfos);

router.route('/:userId').get(userController.getUserMicrositeList);

router
  .route('/generateCustomQRCode')
  .post(userController.generateAndSaveCustomQRCode);

router.route('/customQRCodes/:userId').get(userController.getUserCustomQRCodes);

router
  .route('/connectedMicrositeInfo/:userId')
  .get(userController.getUserConnectedMicrosite);

router
  .route('/customQRCodes/details/:qrCodeId')
  .get(userController.getCustomQRCodeDetails);

router
  .route('/qr-code/customQRCodes/:qrCodeId')
  .patch(userController.updateCustomQRCode)
  .delete(userController.deleteCustomQRCode);

router.route('/login').post(userController.login);

module.exports = router;
