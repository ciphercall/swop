const fs = require('fs');
const { google } = require('googleapis');

// Google Play purchase verification needs a service-account JSON key that is
// NOT committed (purchaseCredential.json is excluded by .gitignore and
// .dockerignore). Without it the endpoint answers 503 instead of failing on an
// import-time credential read.
const credentialFile =
  process.env.GOOGLE_PURCHASE_CREDENTIAL_FILE || 'purchaseCredential.json';
const hasCredential = fs.existsSync(credentialFile);
const packageName = process.env.ANDROID_PACKAGE_NAME || 'com.swop.app';

const auth = hasCredential
  ? new google.auth.GoogleAuth({
      keyFile: credentialFile,
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    })
  : null;

const androidPublisher = auth
  ? google.androidpublisher({
      version: 'v3',
      auth,
    })
  : null;

const getSubscriptionInfo = async (req, res) => {
  const { subscriptionId, purchaseToken: token } = req.body;
  if (!androidPublisher) {
    return res.status(503).send({
      message:
        'Google Play purchase verification is not configured (purchaseCredential.json is missing)',
    });
  }
  try {
    const resData = await androidPublisher.purchases.subscriptions.get({
      packageName,
      subscriptionId,
      token,
    });
    if (resData)
      return res.status(200).send({
        res: resData,
      });
  } catch (err) {
    return res.status(400).send({
      message: err,
    });
  }
};

module.exports = {
  getSubscriptionInfo,
};
