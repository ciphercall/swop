const express = require('express');

const router = express.Router();
const { verifyApp } = require('../../middlewares/auth');
const walletControllet = require('../../controllers/v2/walletController');
// Auth user
// router.use(verifyApp);

router.route('/fetchWalletData').post(walletControllet.fetchWalletData);
router.route('/sendToken').post(walletControllet.sendToken);
router.route('/tokenList').post(walletControllet.tokenList);
router.route('/transactionsList').post(walletControllet.transactionsList);
router.route('/nftList/:address/:solanaAddress').get(walletControllet.nftList);

module.exports = router;
