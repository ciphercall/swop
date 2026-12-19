const express = require('express');

const router = express.Router();

const { userController } = require('../../controllers/v1');

const { verifyApp } = require('../../middlewares/auth');

/****************** User Authentication ****************/

router
  .route('/login')
  /**
   * @api {post} /user/login
   * @apiVersion 1.0.0
   *
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} app-api-key App specific access key

   * @apiParam {String} email User email (required)
   * @apiParam {String} password User password (required)
   *
   * @apiExample
   *   url: http://localhost:8080/user/login
   *
   *   body:
   *   {
   *     "email" : "johndoe@gmail.com",
   *     "password": "yourPassword",
   *   }
   *
   * @apiSuccess Example {json} Success Response:
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Successfully logged in",
   *     "token": "xxxxxxxxxxxx",
   *     "user": Object
   *   }
   */
  .post(userController.login);

router
  .route('/sociallogin')
  /**
   * @api {post} /user/sociallogin
   * @apiVersion 1.0.0
   *
   * @apiHeader {String} Content-Type application/json
   * @apiParam {String} email User email (required)
   *
   * @apiExample
   *   url: http://localhost:8080/user/sociallogin
   *
   *   body:
   *   {
   *     "email" : "johndoe@gmail.com",
   *   }
   *
   * @apiSuccess Example {json} Success Response:
   *   HTTP/1.1 200 OK
   *   {
   *     status: 200,
   *     "state": "success",
   *     "message": "Successfully logged in",
   *     "token": "xxxxxxxxxxxx",
   *     "user": Object
   *   }
   *
   *  HTTP/1.1 200 OK
   *   {
   *     status: 404,
   *     "state": "failed",
   *     "message": "User not found",
   *   }
   */
  .post(userController.socialLogin);

router.route('/checkUser').post(userController.checkUser);
router
  .route('/signup')
  /**
   *@api {post} /user/signup Signup
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiParam {String} name Full name of the user (required) (Minimum 3 & Maximum 50)
   * @apiParam {String} email User email address (required) (Valid email)
   * @apiParam {String} password User password (required) (Minimum 8 and maximum 50 characters, at least one uppercase letter, one lowercase letter and one number)
   * @apiParam {String} mobileNo User mobile no (required)
   * @apiParam {String} address User address (required) (Minimum 5 & Maximum 50)
   * @apiParam {String} bio User bio (required) (Minimum 2 & Maximum 50)
   * @apiParam {String} profilePic User profile picture (required)
   * @apiParam {String} socialSignup Is signup type is social or not (default: false)
   * @apiParam {String} isPremiumUser Subscribe user or not (required)
   * @apiParam {String} notificationToken Device's notification token (required)
   * @apiParam {String} socketId Device's notification token (required)
   *
   * @apiExample
   *    url: http://localhost:8080/user/signup
   *
   *    body:
   *    {
   *      "name": "Jane Doe",
   *      "email": "jane.doe@example.com",
   *      "password": "janedoe",
   *      "mobileNo": "01686121793",
   *      "address": "Dhaka, Bangladesh",
   *      "bio": "bio",
   *      "profilePic": "https://cloudinary.com",
   *      "socialSignup": false,
   *      "isPremiumUser": false,
   *      "notificationToken": "iLbtzvVs29iA2REAhu06PmLhXkTU6bDF:QP5H",
   *      "socketId": "iLbtzvVs29iA2REAhu06PmLhXkTU6bDF:QP5H"
   *    }
   *
   * @apiSuccessExample {json} Success Response:
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Successfully signed up",
   *     "token": "xxxxxxxxxxxx",
   *     "user": Object
   *   }
   */
  .post(userController.signup);

router.route('/forgotPassword').post(userController.forgotPassword);
router.route('/resetPassword').post(userController.resetPassword);
router.route('/sendMail').post(userController.sendMail);

router
  .route('/update-user-wallet-info/:email')
  .put(userController.updateUserWalletInfo);
// Auth user
router.use(verifyApp);

router
  .route('/update')
  /**
   *@api {post} /user/signup Signup
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} name Full name of the user (required) (Minimum 3 & Maximum 50)
   * @apiParam {String} mobileNo User mobile no (required)
   * @apiParam {String} address User address (required) (Minimum 5 & Maximum 50)
   * @apiParam {String} bio User bio (required) (Minimum 2 & Maximum 50)
   * @apiParam {String} profilePic User profile picture (required)
   *
   * @apiExample
   *    url: http://localhost:8080/user/update
   *
   *    body:
   *    {
   *      "name": "Jane Doe",
   *      "mobileNo": "01686121793",
   *      "address": "Dhaka, Bangladesh",
   *      "bio": "bio",
   *      "profilePic": "https://cloudinary.com",
   *    }
   *
   * @apiSuccessExample {json} Success Response:
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "User pofile updated",
   *     "data": Object
   *   }
   */
  .post(userController.updateUser);

router.route('/connect').post(userController.connectMicrosite);
router.route('/deleteConnection').post(userController.deleteConnection);
router.route('/insight').post(userController.insights);
router.route('/withdraw').post(userController.withdrawReferral);

router
  .route('/metadata')
  /**
   *@api {get} /user/metadata Metadata
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} Authorization Bearer token
   * @apiParam {String} url Website Url
   *
   * @apiExample
   *    url: {{URL}}/user/metadata
   *
   *    body:
        {
            "url" : "https://www.swopme.app"
        }
   *
   * @apiSuccessExample {json} Success Response:
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "data": Object
   *   }
   */
  .get(userController.getMetadata);

router.route('/getUser').post(userController.getUser);

router.route('/transaction').post(userController.saveTransactionData);
router.route('/subsribers/:userId').get(userController.getSubscribers);
router
  .route('/subscription')
  .post(userController.validateIosSubscriptionReceipt);
router.route('/delete').post(userController.deleteUser);

module.exports = router;
