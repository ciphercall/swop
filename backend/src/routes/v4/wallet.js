const express = require('express');
const { verifyApp } = require('../../middlewares/auth');
const walletController = require('../../controllers/v4/walletController');

// Auth user
// router.use(verifyApp);

const router = express.Router();

router.route('/sendToken').post(walletController.sendToken);
router.route('/sendNFT').post(walletController.sendNFT);
router.route('/setEns').post(walletController.setEns);
router.route('/checkEnsName/:ensName').get(walletController.checkEnsName);
router.route('/getEnsName/:address').get(walletController.getEnsName);
router.route('/getEnsAddress/:ensName').get(walletController.getEnsAddress);
router.route('/createWallet/:ensName').get(walletController.createWallet);
router.route('/getWallet').post(walletController.getWalletFromMnemonic);
router.route('/fetchWalletData').post(walletController.fetchWalletData);
router.route('/decryptKey').post(walletController.decryptKey);
router.route('/nftList/:address/:solanaAddress').get(walletController.nftList);
router.route('/redeemToken').post(walletController.redeemToken);
router
  .route('/nfts/:blockchain/:walletAddress')
  .get(walletController.getNFTsByAddress);
router.route('/decrypt').post(walletController.decrypt);

module.exports = router;
