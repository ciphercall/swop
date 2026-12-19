const express = require('express');
const { verifyApp } = require('../../middlewares/auth');

const router = express.Router();

const userController = require('../../controllers/v4/userController');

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

router.route('/sendMail').post(userController.sendMail);

// The route for total unread count
router.post('/totalUnreadCount', userController.getTotalUnreadCount);
router.route('/connect').post(userController.connectMicrosite);
router.route('/saveKyc').post(userController.saveKycInfo);
// Auth user
router.use(verifyApp);

module.exports = router;
