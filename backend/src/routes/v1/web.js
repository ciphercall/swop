const express = require('express');

const router = express.Router();
const { webController } = require('../../controllers/v1');


router.route('/user/:id').get(webController.getMicrosite);
router.route('/user/qr/:id').get(webController.getMicrositeQR);
router.route('/qr/:id').get(webController.getQrInfo);
router.route('/updateCount').post(webController.socialTapCount);
router.route('/subscribe').post(webController.subscribe);
router.route('/connect').post(webController.connect);
router.route('/defaultConnection').post(webController.defaultConnections);
router.route('/addConnection').post(webController.addDefaultConnection);
router
  .route('/updateConnection')
  .post(webController.updateDefaultConnectionRank);
router
  .route('/deleteConnection/:id')
  .get(webController.deleteDefaultConnection);
// admin dashboard
router.route('/dashboard').get(webController.dashboard);
// withdraw
router.route('/withdraw').post(webController.updateWithdrawRequest);

router
  .route('/getNftMetadata/:contractAddress/:tokenId/:network')
  .get(webController.getNftMetadata);

router
  .route('/isTokenHolder/:walletAddress/:contractAddress/:network')
  .get(webController.isTokenHolder);

router.route('/pass').post(webController.customPass);

// Auth user
// router.use(verifyWeb);
router.route('/users/referral').get(webController.referral);
router.route('/users/subscribers').get(webController.subscribers);
router.route('/premium').post(webController.updateUserToPremium);
router.route('/getSwopProducts').get(webController.getSwopProducts);
router.route('/delete').post(webController.deleteUserFromWeb);
router.route('/qrnfc').get(webController.updateQRcodeNfc);
module.exports = router;
