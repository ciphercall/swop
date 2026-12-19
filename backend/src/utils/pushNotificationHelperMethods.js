// Firebase service account JSON is a deployment secret and is NOT committed
// (serviceAccountConfig/ is excluded by .gitignore and .dockerignore). When the
// file is missing push notifications are simply disabled instead of crashing
// the API at require time.
let serviceAccount = null;
try {
  // eslint-disable-next-line global-require, import/no-unresolved
  serviceAccount = require('../serviceAccountConfig/firebaseServiceAccount.json');
} catch (error) {
  serviceAccount = null;
}

const User = require('../models/User');

const searchNotificationTokenWithParentId = async (parentId) => {
  try {
    const user = await User.findById(parentId);
    if (user) {
      return user.notificationToken;
    }
  } catch (error) {
    console.log('Error finding user:', error);
    throw new Error('User not found');
  }

  // No hardcoded device token: notification tokens live in the database.
};

const returnNotificationObject = (notificationObj) => {
  console.log('notification', notificationObj);
  const { title, body } = notificationObj;
  return {
    title,
    body,
    // image: notificationObj.image,
    sound: 'default',
  };
};

module.exports = {
  serviceAccount,
  returnNotificationObject,
  searchNotificationTokenWithParentId,
};
