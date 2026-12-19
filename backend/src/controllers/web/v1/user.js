const User = require('../../../models/User'); // Adjust the path to your model
const catchAsync = require('../../../utils/catchAsync'); // Adjust the path to your utility

const CustomQRCode = require('../../../models/CustomQRCode');

const {
  deleteCloudinaryImage,
} = require('../../../helper/deleteCloudineryImage');

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
// const { promisify } = require('util');
const SessionWeb = require('../../../models/SessionWeb');
const Connection = require('../../../models/Connection');
const Transaction = require('../../../models/Transaction');
const Subscriber = require('../../../models/Subscriber');
// const { micrositesInfos } = require('../../../helper/microsite');
const {
  validateIosSubscriptionReceipt,
  connectionInfos,
  micrositesInfos,
} = require('../../../controllers/v1/userController');

const { setDataInRedis } = require('../../../utils/redis');
const { generateAndEncodeQrCode } = require('../../../helper/microsite/qrcode');
const { JWT_SECRET } = require('../../../config');
/**
 * @api {get} /microsite/:micrositeId Get Microsite Details
 * @apiVersion 1.0.0
 * @apiHeader {String} Content-Type application/json
 * @apiHeader {String} auth-token User access token
 * @apiParam {String} micrositeId Microsite id (required)
 * @apiExample
 *   url: http://localhost:8080/microsite/63392f90bfe14f652b4c66b4
 * @apiSuccessExample
 *   HTTP/1.1 200 OK
 *   {
 *     "state": "success",
 *     "message": "Microsite details retrieved successfully",
 *     "data": {
 *       "_id": "63392f90bfe14f652b4c66b4",
 *       "name": "Example Microsite",
 *       "bio": "This is an example microsite.",
 *       ...
 *     }
 *   }
 * @apiErrorExample
 * HTTP/1.1 404 Not Found
 * {
 *   "state": "error",
 *   "message": "Microsite not found",
 *   "data": {}
 * }
 */
const getUserMicrositeList = catchAsync(async (req, res) => {
  const { userId } = req.params;
  // Populate the necessary fields in the "info" object while fetching all other fields
  const micrositeList = await User.findById(userId).populate('microsites');
  if (!micrositeList) {
    return res.status(404).json({
      state: 'error',
      message: 'user not found',
      data: {},
    });
  }
  res.status(200).json({
    state: 'success',
    message: 'Microsite list retrieved successfully',
    data: micrositeList,
  });
});

// const generateAndSaveCustomQRCode = async (req, res) => {
//   try {
//     const {
//       user,
//       name,
//       data,
//       qrCodeUrl,
//       qrDotColor,
//       qrCodeSvgName,
//       overLayImage,
//       backgroundColor,
//       dotsOptions,
//       cornersSquareOptions,
//       cornersDotOptions,
//     } = req.body;

//     const newQRCode = new CustomQRCode({
//       user,
//       name,
//       data,
//       qrCodeUrl,
//       qrDotColor,
//       qrCodeSvgName,
//       overLayImage,
//       backgroundColor,
//       dotsOptions,
//       cornersSquareOptions,
//       cornersDotOptions,
//     });

//     const savedQRCode = await newQRCode.save();
//     res.status(201).json(savedQRCode);
//   } catch (error) {
//     res.status(400).json({ message: error.message });
//   }
// };
const generateAndSaveCustomQRCode = async (req, res) => {
  const {
    userId,
    customQrData,
    qrCodeName,
    data,
    qrCodeSvgName,
    dotsOptions,
    cornersSquareOptions,
    cornersDotOptions,
  } = req.body;

  // Validate required fields
  if (!userId || !customQrData || !qrCodeName || !data) {
    return res.status(400).json({
      status: 'error',
      message: 'Missing required fields',
    });
  }

  customQrData.data = data;
  const qrDotColor = customQrData.dotsOptions?.color || '#000000';
  const overLayImage =
    customQrData?.image ||
    'https://res.cloudinary.com/dziyri2ge/image/upload/v1733291723/qr-logo_mwasoz_rovk45.png';
  const backgroundColor = customQrData.backgroundOptions?.color || '#ffffff';

  try {
    // Verify overlay image exists before generating QR code
    const checkImage = async (url) => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Image not found');
        return true;
      } catch (err) {
        return false;
      }
    };

    const imageExists = await checkImage(overLayImage);
    if (!imageExists) {
      return res.status(400).json({
        status: 'error',
        message: 'Overlay image URL is invalid or not accessible',
      });
    }

    const style = {
      ...customQrData,
      height: 550,
      width: 550,
      margin: 50,
      image: overLayImage, // Ensure image URL is passed correctly
    };

    const qrCodeUrl = await generateAndEncodeQrCode(style);

    const customQRCode = new CustomQRCode({
      user: userId,
      name: qrCodeName,
      data: data,
      qrCodeUrl: qrCodeUrl,
      qrDotColor: qrDotColor,
      qrCodeSvgName: qrCodeSvgName,
      overLayImage: overLayImage,
      backgroundColor: backgroundColor,
      dotsOptions,
      cornersSquareOptions,
      cornersDotOptions,
    });

    await customQRCode.save();

    return res.status(200).json({
      status: 'success',
      data: customQRCode,
    });
  } catch (err) {
    console.error('QR Code Generation Error:', err);
    return res.status(500).json({
      status: 'error',
      message: 'Error generating QR code: ' + err.message,
    });
  }
};

const getUserCustomQRCodes = async (req, res) => {
  const { userId } = req.params;

  try {
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    const customQRCodes = await CustomQRCode.find({ user: userId });

    return res.status(200).json({
      status: 'success',
      data: customQRCodes,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: 'error',
      message: 'Error fetching custom QR codes',
    });
  }
};

const getUserConnectedMicrosite = async (req, res) => {
  const { userId } = req.params;
  try {
    const connection = await Connection.findOne({ userId: userId });
    // console.log('🚀 ~ getUserConnectedMicrosite ~ connection:', connection);
    if (!connection) {
      return res.status(200).json({
        status: 'success',
        data: [],
      });
    }
    const { followers, cId } = connection;

    const connections = await connectionInfos({ followers, following: cId });

    return res.status(200).json({
      status: 'success',
      data: connections,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: 'error',
      message: 'Error fetching connections data',
    });
  }
};

const getCustomQRCodeDetails = async (req, res) => {
  const { qrCodeId } = req.params;

  try {
    const customQRCode = await CustomQRCode.findById(qrCodeId);

    return res.status(200).json({
      state: 'success',
      data: customQRCode,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

const updateCustomQRCode = async (req, res) => {
  const { qrCodeId } = req.params;
  const {
    customQrData,
    qrCodeName,
    data,
    qrCodeSvgName,
    dotsOptions,
    cornersSquareOptions,
    cornersDotOptions,
    userId,
  } = req.body;

  try {
    const customQRCode = await CustomQRCode.findById(qrCodeId);

    if (!customQRCode) {
      return res.status(404).json({
        status: 'fail',
        message: 'Custom QR Code not found',
      });
    }

    customQrData.data = data;
    const qrDotColor =
      customQrData.dotsOptions?.color || customQRCode.qrDotColor;
    const overLayImage = customQrData.image || customQRCode.overLayImage;
    const backgroundColor =
      customQrData.backgroundOptions?.color || customQRCode.backgroundColor;

    const style = {
      ...customQrData,
      height: 550,
      width: 550,
      margin: 50,
    };
    const qrCodeUrl = await generateAndEncodeQrCode(style);

    customQRCode.name = qrCodeName;
    customQRCode.data = data;
    customQRCode.qrCodeUrl = qrCodeUrl;
    customQRCode.qrDotColor = qrDotColor;
    customQRCode.qrCodeSvgName = qrCodeSvgName;
    customQRCode.overLayImage = overLayImage;
    customQRCode.backgroundColor = backgroundColor;
    customQRCode.dotsOptions = dotsOptions;
    customQRCode.cornersSquareOptions = cornersSquareOptions;
    customQRCode.cornersDotOptions = cornersDotOptions;
    customQRCode.user = userId;

    console.log('custom qr code data', customQRCode);

    await customQRCode.save();

    return res.status(200).json({
      status: 'success',
      data: customQRCode,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: 'error',
      message: 'Error updating QR code',
    });
  }
};

const deleteCustomQRCode = async (req, res) => {
  const { qrCodeId } = req.params;

  try {
    const customQRCode = await CustomQRCode.findById(qrCodeId);

    const defaultOverlayImage =
      'https://res.cloudinary.com/dziyri2ge/image/upload/v1733291723/qr-logo_mwasoz_rovk45.png';

    if (!customQRCode) {
      return res.status(404).json({
        status: 'fail',
        message: 'Custom QR Code not found',
      });
    }

    // console.log('custom qr code', customQRCode);

    if (defaultOverlayImage != customQRCode?.overLayImage) {
      await deleteCloudinaryImage(customQRCode?.overLayImage);
    }

    await customQRCode.remove();

    return res.status(204).json({
      status: 'success',
      message: 'Custom QR Code deleted successfully',
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: 'error',
      message: 'Error deleting QR code',
    });
  }
};

const login = catchAsync(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });

  if (!user) {
    return res.status(404).json({
      state: 'failed',
      message: 'User not found',
    });
  }

  const validPass = await bcrypt.compare(req.body.password, user.password); // Check password is correct or not

  if (!validPass) {
    return res.status(400).json({
      state: 'failed',
      message: 'Invalid password',
    });
  }

  /* eslint-diable no-underscore-dangle */
  const token = jwt.sign({ _id: user._id }, JWT_SECRET); // Create and assign a token

  return res.status(200).json({
    state: 'success',
    message: 'Successfully logged in',
    token,
    user,
  });
});

const userInfos = catchAsync(async (req, res) => {
  const user = req.user; // user is already verified and attached to req by verifyApp middleware

  const { followers, cId, platform } = await Connection.findOne({
    userId: user._id,
  });

  let notificationToken = '';
  if (req.body.notificationToken) {
    notificationToken = req.body.notificationToken;
    user.notificationToken = notificationToken;
    await user.save();
  }

  // Check subscription expiration date
  if (user.isPremiumUser) {
    const transactionDataLen =
      user.paymentInfo.subscribe.transactionData.length;
    const transactionObjectId =
      user.paymentInfo.subscribe.transactionData[transactionDataLen - 1];
    const transaction = await Transaction.findById(transactionObjectId);
    if (transaction && transaction.receipt) {
      const { purchaseToken } = transaction.receipt;
      if (purchaseToken) {
        const currentTime = Date.now();
        const endDate = user.paymentInfo.subscribe.subscriptionEndDate;
        if (currentTime > endDate) {
          if (platform === 'ios') {
            const { expiresDateMs } = await validateIosSubscriptionReceipt(
              purchaseToken
            );
            if (expiresDateMs > endDate) {
              user.paymentInfo.subscribe.subscriptionEndDate = expiresDateMs;
              await user.save();
            } else {
              user.isPremiumUser = false;
              await user.save();
            }
          }
        }
      }
    }
  }

  const connections = await connectionInfos({ followers, following: cId });
  const updateUser = {
    ...user.toObject(),
    subscriber: user.subscriber,
    totalConnection: connections.following.length,
    connections,
    notificationToken,
  };

  if (updateUser.microsites.length > 0) {
    const micrositeData = await micrositesInfos(updateUser.microsites);
    updateUser.microsites = micrositeData;
  }

  if (updateUser.subscriber.length > 0) {
    const subscriberData = await Promise.all(
      updateUser.subscriber.map(async (item) => {
        const subscribe = await Subscriber.findById(item);
        return subscribe;
      })
    );
    updateUser.subscriber = subscriberData;
  }

  await setDataInRedis(user._id.toString(), updateUser);

  return res.status(200).json({
    state: 'success',
    data: updateUser,
  });
});

const logout = catchAsync(async (req, res) => {
  const token = req.cookies.jwt;
  const session = await SessionWeb.findOne({
    token,
  });

  if (!session) {
    return res.status(401).json({
      state: 'failed',
      message: 'Unauthorized',
    });
  }

  await SessionWeb.updateOne(
    {
      token,
    },
    {
      isActive: false,
    }
  );

  res.clearCookie('jwt');

  return res.status(200).json({
    state: 'success',
    message: 'Successfully logged out',
  });
});

module.exports = {
  getUserMicrositeList,
  generateAndSaveCustomQRCode,
  getUserCustomQRCodes,
  getCustomQRCodeDetails,
  updateCustomQRCode,
  deleteCustomQRCode,
  login,
  getUserConnectedMicrosite,
  userInfos,
  logout,
};
