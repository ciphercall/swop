const express = require('express');

const router = express.Router();
const {
  getMicrosite,
  isTokenHolder,
  getUserData,
  getMicrositeByEns,
} = require('../../controllers/v2/webController');

router.route('/user/:username').get(getMicrosite);
router.route('/userData/:userId').get(getUserData);
router.route('/microsite/:ens').get(getMicrositeByEns);
router
  .route('/isTokenHolder/:walletAddress/:contractAddress/:network')
  .get(isTokenHolder);

module.exports = router;
