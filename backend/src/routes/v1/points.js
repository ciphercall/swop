const express = require('express');

const router = express.Router();

const { pointsController } = require('../../controllers/v1');

// const { verifyApp } = require('../../middlewares/auth');

/****************** User Authentication ****************/

router.route('/').post(pointsController.CreateOrUpdatePoints);
router.route('/user/point/:userId').get(pointsController.UserTotalPoints);
router.route('/user/:userId').get(pointsController.UserPointData);

//campaign
router
  .route('/campaign')
  .get(pointsController.GetAllCampaigns)
  .post(pointsController.CreateCampaign);

router
  .route('/campaign/updatePointList')
  .put(pointsController.UpdateCampaignPointList);

router.route('/campaign/:id').put(pointsController.UpdateCampaign);

// router
//   .route('/sociallogin')
//   .post(userController.socialLogin);

// router.route('/checkUser').post(userController.checkUser);
// router
//   .route('/signup')
//   .post(userController.signup);

// router.route('/forgotPassword').post(userController.forgotPassword);
// router.route('/resetPassword').post(userController.resetPassword);
// router.route('/sendMail').post(userController.sendMail);
// Auth user
// router.use(verifyApp);

module.exports = router;
