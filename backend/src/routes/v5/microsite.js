const express = require('express');
const micrositeController = require('../../controllers/v5/micrositeController');
const socialMediaController = require('../../controllers/v5/socialMediaController');

const qrCodeController = require('../../controllers/v5/qrCodeController');

const { verifyApp } = require('../../middlewares/auth');
const upload = require('../../middlewares/multer');
const router = express.Router();
// Auth user
router.use(verifyApp);
// Microsite routes
router
  .route('/')
  .post(micrositeController.createMicrosite)
  .patch(micrositeController.updateMicrosite)
  .delete(micrositeController.deleteMicrosite);

router.post('/subscribe', micrositeController.createSubscriber);
router.route('/pkpassUrl').post(micrositeController.addPKPass);
router.route('/createPkPass/:id').get(micrositeController.createPkPass);

router.route('/activateQrCode').post(micrositeController.activateQrCode);
router.route('/activateNFC').post(micrositeController.activateNFC);
router.post('/tap', micrositeController.tapCounter);
router.route('/walletChatList').post(micrositeController.walletChatList);
// Social media routes
router
  .route('/social-media')
  .post(upload.single('file'), socialMediaController.createSocialMedia)
  .patch(upload.single('file'), socialMediaController.updateSocialMedia)
  .delete(socialMediaController.deleteSocialMedia);

router.route('/bypassOnOff').post(socialMediaController.bypassOnOff);

// Qrcode routes
router.route('/customQrCode').post(qrCodeController.createQrCode);
router.route('/getQrCode/:id').get(qrCodeController.getQrCode);

module.exports = router;
