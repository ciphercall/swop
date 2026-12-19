const express = require('express');
const walletController = require('../../controllers/v5/walletController');

const router = express.Router();

router.route('/tokenList').post(walletController.tokenList);
router.route('/tokenTotalPrice').post(walletController.tokenTotalPrice);
router.route('/create-balance').post(walletController.createWalletBalance);
router
  .route('/create-login-balance')
  .post(walletController.createLoginWalletBalance);
router.route('/sendToken').post(walletController.sendToken);
router.route('/redeemToken').post(walletController.redeemToken);
router.route('/getBalance/:userId').get(walletController.getBalance);

module.exports = router;
