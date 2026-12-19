const express = require('express');

const router = express.Router();
const { subscriptionController } = require('../../controllers/v1');

router.route('/info').post(subscriptionController.getSubscriptionInfo);
module.exports = router;
