const express = require('express');

const router = express.Router();
const { verifyApp } = require('../../middlewares/auth');

const { walletController } = require('../../controllers/v1');
// Auth user
// router.use(verifyApp);
router.route('/storeWallet').post(walletController.storeWallet);
router.route('/checkUsername/:username').get(walletController.checkUsername);
router
  .route('/checkUsernameWithAddress/:address')
  .get(walletController.checkUsernameWithAddress);
router
  .route('/checkAddressWithUserName/:userName')
  .get(walletController.checkAddressWithUserName);
router.route('/encrypt').post(walletController.encrypt);
router.route('/checkValidPharse').get(walletController.checkValidPhrase);
router.route('/decrypt').post(walletController.decrypt);
router.route('/createWallet').get(walletController.createWallet);
router.route('/validPhrase').post(walletController.checkValidPhrase);
router.route('/getBalance/:address').get(walletController.getBalanceApi);

router.route('/gasFee').post(walletController.calculateGasFee);
router.route('/fetchWalletData').post(walletController.fetchWalletData);
router.route('/sendToken').post(walletController.sendToken);
router.route('/getWallet').post(walletController.getWalletFromMnemonic);
router.route('/tokenList').post(walletController.tokenList);
router.route('/transactionsList').post(walletController.transactionsList);
router.route('/nftList/:address').get(walletController.nftList);
router.route('/sendNFT').post(walletController.sendNFT);
router.route('/blockchainAddress').post(walletController.blockchainAddresses);
router
  .route('/getTokenHistoricalData')
  .post(walletController.getTokenHistoricalData);

module.exports = router;
