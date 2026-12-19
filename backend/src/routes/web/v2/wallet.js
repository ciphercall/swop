const express = require('express');

const router = express.Router();

const walletController = require('../../../controllers/web/v2/walletController');

router.route('/getPeerData').post(walletController.getPeerData);
router
  .route('/getRedeemTokenFromPool/:poolId')
  .get(walletController.getRedeemTokenFromPool);
router.route('/redeemToken').post(walletController.redeemToken);
router
  .route('/createRedeemptionPool')
  .post(walletController.createRedeemptionPool);
router.route('/deleteRedeemLink').delete(walletController.deleteRedeemFromPool);
router
  .route('/getRedeemPoolList/:privyUserId')
  .get(walletController.redeemPoolList);

module.exports = router;
