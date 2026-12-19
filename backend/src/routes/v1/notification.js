const express = require('express');

const router = express.Router();
const { notificationController } = require('../../controllers/v1');

router.route('/').post(notificationController.testPushNotificationController);
router.route('/headsup').post(notificationController.testHeadsUpNotification);
router
  .route('/commonNotification')
  /**
  *@api {POST} /notification/commonNotification Send Notification With Title & Body
  *@apiHeader {String} Content-Type application/json
  *@apiParam {String} parentId User Id (required)
  *@apiParam {String} notification object (required)
  *@apiParam {String} title notification object props (required)
  *@apiParam {String} body notification object props (required)
  *@apiExample
  *    url: {{URL}}/notification/commonNotification
  *
  * body: {
    "parentId":"64041e17b1b662dbb976bf81",
    "notification": {
        "title": "Swop",
         "body": "You just connected with towhid"
    }
   }
 *
 * @apiSuccessExample {json} Success Response:
   *   HTTP/1.1 200 OK
      {
          "state": true,
      }
 */
  .post(notificationController.sendCommonNotification);

module.exports = router;
