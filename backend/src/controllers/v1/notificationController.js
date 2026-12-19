const admin = require('firebase-admin');

const {
  realAndroidDeviceToken,
  realIosDeviceToken,
  serviceAccount,
  searchNotificationTokenWithParentId,
  returnNotificationObject,
} = require('../../utils/pushNotificationHelperMethods');

// Firebase is optional: without serviceAccountConfig/firebaseServiceAccount.json
// the app still boots and every send helper returns false.
if (serviceAccount && !admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (error) {
    console.warn(
      'Firebase push notifications disabled:',
      error.message || error
    );
  }
}

const sendNotification = async (notificationObject) => {
  const { receiverNotificationToken, notification } = notificationObject;
  if (!admin.apps.length) {
    console.warn('Push notifications are not configured; skipping send.');
    return false;
  }
  try {
    const message = {
      tokens: [receiverNotificationToken],
      notification: returnNotificationObject(notification),
      contentAvailable: true,
      priority: 'high',
    };
    await admin.messaging().sendMulticast(message);
    return true;
  } catch (error) {
    console.log('Error sending message:', error);
    return false;
  }
};

const sendPushNotification = async (message) => {
  if (!admin.apps.length) {
    console.warn('Push notifications are not configured; skipping send.');
    return false;
  }
  try {
    await admin.messaging().send(message);
    return true;
  } catch (error) {
    console.log('Error sending message:', error);
    return false;
  }
};

const sendHeadsUpNotification = (notificationObject) => {
  const { receiverNotificationToken } = notificationObject;
  if (!admin.apps.length) {
    console.warn('Push notifications are not configured; skipping send.');
    return;
  }
  const message = {
    notification: {
      title: 'Heads-up notification',
      body: 'This is a heads-up notification!',
    },
    android: {
      notification: {
        channel_id: 'high-priority',
        priority: 'high',
      },
    },
    data: {
      android_channel_id: 'high-priority',
      priority: 'high',
    },
    token: receiverNotificationToken,
  };
  admin
    .messaging()
    .send(message)
    .then((response) => {
      // Response is a message ID string.
      console.log('Successfully sent message:', response);
    })
    .catch((error) => {
      console.log('Error sending message:', error);
    });
};

const testHeadsUpNotification = async (req, res) => {
  const { receiverNotificationToken } = req.body;
  try {
    sendHeadsUpNotification(req.body);
    return res.status(200).send({
      token: receiverNotificationToken,
    });
  } catch (err) {
    return res.status(400).send({
      message: err,
    });
  }
};

const testPushNotificationController = async (req, res) => {
  try {
    const { receiverNotificationToken, notification } = req.body;

    sendNotification({ receiverNotificationToken, notification });
    return res.status(200).send({
      status: true,
    });
  } catch (err) {
    return res.status(400).send({
      message: 'User not found here',
      status: false,
    });
  }
};

const sendCommonNotification = async (req, res) => {
  try {
    const { parentId, notification } = req.body;
    const receiverNotificationToken = await searchNotificationTokenWithParentId(
      parentId
    );

    // const notify = sendNotification({
    //   receiverNotificationToken,
    //   notification,
    // });
    const message = {
      token: receiverNotificationToken,
      notification,
    };
    const notify = await sendPushNotification(message);
    if (notify) {
      return res.status(200).send({
        status: true,
      });
    }

    return res.status(200).send({
      status: false,
    });
  } catch (err) {
    return res.status(200).send({
      message: 'User not found',
      status: false,
    });
  }
};

module.exports = {
  sendNotification,
  testPushNotificationController,
  sendCommonNotification,
  testHeadsUpNotification,
  sendPushNotification,
};
