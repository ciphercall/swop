const express = require('express');
const router = express.Router();

const nftController = require('../../../controllers/web/v1/nft');
const { verifyApp } = require('../../../middlewares/auth');

// Create a new createPaymentIntent for stripe
router.route('/createPaymentIntent').post(nftController.createPaymentIntent);

// Create a new NFT collection
router.route('/collections').post(verifyApp, nftController.createCollection);

// Create a new Template
router.route('/template').post(verifyApp, nftController.createTemplate);

// Fetch all the templates along with their collections
router.route('/getAllTemplatesAndCollections').get(verifyApp, nftController.fetchTemplatesGroupedByCollections);

// Fetch all the templates along with their collections
router.route('/getTemplateDetails').get(nftController.getTemplateDetails);

// View all NFT collections along with their NFTs
router.route('/collections').get(verifyApp, nftController.getAllCollectionsWithNFTs);

// Create a solana order
router.route('/createSolanaOrder').post(nftController.createSolanaOrder);

// Create a stripe order
router.route('/createStripeOrder').post(nftController.createStripeOrder);

// Create a ethereum order
router.route('/createEthereumOrder').post(nftController.createEthereumOrder);

// Create a NFT mint
router.route('/mintNft').post(nftController.mintNft); 

// Create a order
router.route('/createOrder').post(nftController.createOrder);

// Fetch orders for the authenticated user
router.route('/fetchUserOrders').get(verifyApp, nftController.fetchUserOrders); // Newly added route

router.route('/orders/:orderId').get(verifyApp, nftController.getOrderById); // Newly added route

// Create a order
router.route('/getOrders').post(verifyApp, nftController.getOrders);

router.route('/userCart').post(verifyApp, nftController.saveCartToUserCart);

router.route('/userCart/qty').post(verifyApp, nftController.updateCartQuantity);

router.route('/userCart').get(verifyApp, nftController.getUserCart);
router.route('/checkout/userCart').get(nftController.getUserCart);

router.route('/deleteCartItem/:cartId').delete(verifyApp, nftController.deleteCartItem);

router.route('/createCrossmintOrder').post(verifyApp, nftController.createCrossmintOrder);

router.route('/cashflow/:type').get(verifyApp, nftController.cashFlow);

// New routes for the new mint and order flow starts from below

router.route('/createNftTypes').post(verifyApp, nftController.createNftTypes);

router.route('/templateLocal').post(verifyApp, nftController.createTemplateLocal);

router.route('/fetchTemplatesGroupedByNftTypes').get(verifyApp, nftController.fetchTemplatesGroupedByNftTypes);

router.route('/getTemplateDetailsLocal').get(verifyApp, nftController.getTemplateDetailsLocal);

module.exports = router;
