const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sgMail = require('@sendgrid/mail');
const { v4: uuidv4 } = require('uuid');
const { parser } = require('html-metadata-parser');
const NodeGeocoder = require('node-geocoder');
const path = require('path');
const ejs = require('ejs');
const axios = require('axios');
const User = require('../../models/User');
const Connection = require('../../models/Connection');
const Microsite = require('../../models/Microsite');
const Withdrawal = require('../../models/Withdrawal');
const Subscriber = require('../../models/Subscriber');
const Transaction = require('../../models/Transaction');
const SocialSmall = require('../../models/SocialSmall');
const SocialLarge = require('../../models/SocialLarge');
const InfoBar = require('../../models/InfoBar');
const Product = require('../../models/Product');
const Contact = require('../../models/Contact');
const DeleteUser = require('../../models/DeleteUser');
const Kyc = require('../../models/Kyc');
const { makeid } = require('../../utils/string');
const createTimeStamps = require('../../utils/createTimeStamp');
const Session = require('../../models/Session');
const { micrositesInfos } = require('../../helper/microsite');
const { connectionInfos } = require('../../helper/connection');
const {
  SEND_GRID_KEY,
  IOS_SHARED_SECRET,
  JWT_SECRET,
  JWT_EXPIRES_IN,
} = require('../../config');
sgMail.setApiKey(SEND_GRID_KEY);

const {
  signupValidation,
  loginValidation,
  validateConnection,
  updateUserValidation,
  withdrawalValidation,
} = require('../../utils/schemaValidation');

const catchAsync = require('../../utils/catchAsync');
const AppError = require('../../utils/appError');
const { getDataFromRedis, setDataInRedis } = require('../../utils/redis');
const last30days = require('../../utils/last30days');
const { sendPushNotification } = require('./notificationController');

const sendMail = async ({ name, email }) => {
  const currentDir = __dirname;
  // get the parent directory of the current directory
  const parentDir = path.resolve(currentDir, '..');

  try {
    const emailTemplate = await ejs.renderFile(
      path.join(parentDir, '/templates/welcome-mail.ejs'),
      {
        name,
      }
    );

    const msg = {
      to: email,
      from: 'SWOP <info@swopme.co>',
      subject: 'Welcome to Swop',
      html: emailTemplate,
    };

    await sgMail.send(msg);
  } catch (error) {
    return null;
  }
};

const validateIosSubscriptionReceipt = async (purchaseToken) => {
  const testUrl = 'https://sandbox.itunes.apple.com/verifyReceipt';
  const productionUrl = 'https://buy.itunes.apple.com/verifyReceipt';

  const productionOptions = {
    method: 'POST',
    url: productionUrl,
    headers: {
      'Content-Type': 'application/json',
    },
    data: {
      password: IOS_SHARED_SECRET,
      'receipt-data': purchaseToken,
      'exclude-old-transactions': true,
    },
  };

  const productionResponse = await axios(productionOptions);
  const { status } = productionResponse.data;

  if (status === 0) {
    return productionResponse.data.latest_receipt_info[0];
  }
  if (status === 21007) {
    // Receipt validation failed with "Sandbox receipt used in production" error,
    // try validating against the test environment
    const testOptions = {
      ...productionOptions,
      url: testUrl,
    };
    const testResponse = await axios(testOptions);
    const { status: testStatus, latest_receipt_info: testLatestReceiptInfo } =
      testResponse.data;

    if (testStatus === 0) {
      return testLatestReceiptInfo[0];
    }
    return undefined;
  }
  return undefined;
};

const login = catchAsync(async (req, res) => {
  console.log('req.body', req.body);
  // const { platform } = req.body;
  const { error } = loginValidation(req.body); // validate data befor login a user
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const user = await User.findOne({ email: req.body.email }); // Checking if the email exist

  if (!user)
    return res
      .status(400)
      .send({ state: 'failed', message: 'Email not found' });

  const validPass = await bcrypt.compare(req.body.password, user.password); // Check password is correct or not

  if (!validPass)
    return res
      .status(400)
      .send({ state: 'failed', message: 'Invalid Password' });

  /**
   * Disable this block of code to allow multiple sessions
   */

  // Track active user sessions
  // const activeSessions = await Session.find({ user: user._id });
  // if (activeSessions) {
  //   // Invalidate all existing sessions for the user
  //   await Session.updateMany({ user: user._id }, { isActive: false });
  // }

  /* eslint-diable no-underscore-dangle */
  const token = jwt.sign({ _id: user._id }, JWT_SECRET); // Create and assign a token
  const session = new Session({ user: user._id, token, isActive: true });
  await session.save();
  const { followers, cId } = await Connection.findOne({ userId: user._id });

  let notificationToken = '';
  if (req.body.notificationToken) {
    notificationToken = req.body.notificationToken;
    user.notificationToken = notificationToken;
    await user.save();
  }

  //check subscription expire date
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
          user.isPremiumUser = false;
          await user.save();
          // if (platform === 'ios') {
          //   // const { expiresDateMs } = await validateIosSubscriptionReceipt(
          //   //   purchaseToken
          //   // );
          //   if (expiresDateMs > endDate) {
          //     user.paymentInfo.subscribe.subscriptionEndDate = expiresDateMs;
          //     await user.save();
          //   } else {
          //     user.isPremiumUser = false;
          //     await user.save();
          //   }
          // }
        }
      }
    }
  }

  const connections = await connectionInfos({ followers, following: cId });
  const updateUser = {
    ...user.toObject(),
    subscirber: user.subscriber,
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

  return res.status(200).send({
    state: 'success',
    message: 'Successfully logged in',
    data: updateUser,
    token,
  });
});

const socialLogin = catchAsync(async (req, res) => {
  // Validate data before create a user
  // const { platform } = req.body;
  req.body.password = JWT_SECRET;
  const { error } = loginValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const user = await User.findOne({ email: req.body.email }); // Checking if the email exist
  if (!user)
    return res
      .status(400)
      .send({ state: 'failed', message: 'Email not found' });

  // Track active user sessions
  const activeSessions = await Session.find({ user: user._id });
  if (activeSessions) {
    // Invalidate all existing sessions for the user
    await Session.updateMany({ user: user._id }, { isActive: false });
  }

  /* eslint-diable no-underscore-dangle */
  const token = jwt.sign({ _id: user._id }, JWT_SECRET); // Create and assign a token
  const session = new Session({ user: user._id, token, isActive: true });
  await session.save();
  const { followers, cId } = await Connection.findOne({ userId: user._id });

  let notificationToken = '';
  if (req.body.notificationToken) {
    notificationToken = req.body.notificationToken;
    user.notificationToken = notificationToken;
    await user.save();
  }

  //check subscription expire date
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
          user.isPremiumUser = false;
          await user.save();
          // if (platform === 'ios') {
          //   const { expiresDateMs } = await validateIosSubscriptionReceipt(
          //     purchaseToken
          //   );
          //   if (expiresDateMs > endDate) {
          //     user.paymentInfo.subscribe.subscriptionEndDate = expiresDateMs;
          //     await user.save();
          //   } else {
          //     user.isPremiumUser = false;
          //     await user.save();
          //   }
          // }
        }
      }
    }
  }

  const connections = await connectionInfos({ followers, following: cId });
  const updateUser = {
    ...user.toObject(),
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

  return res.status(200).send({
    state: 'success',
    message: 'Successfully logged in',
    data: updateUser,
    token,
  });
});

const checkUser = catchAsync(async (req, res) => {
  const emailExist = await User.findOne({ email: req.body.email }); // Checking if the user is already in the database
  if (emailExist)
    return res.status(400).send({
      state: 'failed',
      message: 'Email already exists',
    });
  return res.status(200).send({ state: 'success', message: 'User not found' });
});
const signup = catchAsync(async (req, res) => {
  const {
    name,
    email,
    mobileNo,
    address,
    bio,
    dob,
    profilePic,
    socialSignup,
    isPremiumUser,
    notificationToken,
  } = req.body;

  if (socialSignup) req.body.password = JWT_SECRET;
  const { error } = signupValidation(req.body); // Validate data before create a user
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const emailExist = await User.findOne({ email }); // Checking if the user is already in the database
  if (emailExist)
    return res
      .status(400)
      .send({ state: 'failed', message: 'Email already exists' });

  //const salt = await bcrypt.genSalt(10);
  const hashPassword = await bcrypt.hash(req.body.password, 10); // Hash passwords

  const uniqueid = makeid(8); // User unique id

  const referrallink = `https://swopme.co/shop/${uniqueid}`; // Referral link

  const savedUser = await User.create({
    name,
    email,
    password: hashPassword,
    mobileNo,
    address,
    bio,
    dob,
    profilePic,
    referralCode: uniqueid,
    referralLink: referrallink,
    uniqueId: uniqueid,
    socialSignup,
    isPremiumUser,
    notificationToken,
    correlationId: uuidv4(),
    paymentInfo: {
      referral: [],
      subscriber: {
        subscriptionStartDate: null,
        subscriptionEndDate: null,
        transactionData: [],
      },
    },
  });

  const token = jwt.sign({ _id: savedUser._id }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  const session = new Session({ user: savedUser._id, token, isActive: true });
  await session.save();

  const connection = new Connection({
    userId: savedUser._id,
    cId: [],
    pId: [],
    followers: [],
  });

  const saveConnection = await connection.save();
  const { followers, cId } = saveConnection;
  const connections = await connectionInfos({ followers, following: cId });
  const updateUser = {
    ...savedUser.toObject(),
    totalConnection: connections.following.length,
    connections,
  };

  await setDataInRedis(savedUser._id.toString(), updateUser);
  const message = {
    token: notificationToken,
    notification: {
      title: 'Welcome!',
      body: `Hello ${name}, welcome to Swop`,
    },
  };
  await sendPushNotification(message);
  await sendMail({ name, email });
  return res.status(200).send({
    state: 'success',
    message: 'Successfully signed up',
    data: updateUser,
    token,
  });
});

const updateUser = catchAsync(async (req, res, next) => {
  const { error } = updateUserValidation(req.body); // validate data before update user
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const {
    _id,
    name,
    mobileNo,
    countryCode,
    countryFlag,
    address,
    apt,
    bio,
    profilePic,
    dob,
  } = req.body;

  const user = await User.findById(_id);
  if (!user) {
    return next(new AppError(`User Id: ${_id} not found`, 404));
  }

  user.name = name;
  user.mobileNo = mobileNo;
  user.address = address;
  user.bio = bio;
  user.profilePic = profilePic;
  user.dob = dob;
  user.countryCode = countryCode;
  user.countryFlag = countryFlag;
  user.apt = apt;
  await user?.save();

  const userCache = await getDataFromRedis(_id);

  if (userCache) {
    const cacheData = JSON.parse(userCache);

    cacheData.name = user.name;
    cacheData.mobileNo = user.mobileNo;
    cacheData.countryCode = user.countryCode;
    cacheData.countryFlag = user.countryFlag;
    cacheData.address = user.address;
    cacheData.apt = user.apt;
    cacheData.bio = user.bio;
    cacheData.dob = user.dob;
    cacheData.profilePic = user.profilePic;

    await setDataInRedis(_id, cacheData);

    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'User info updated',
      data: cacheData,
    });
  }
  const { followers, cId } = await Connection.findOne({ userId: user._id });
  const connections = await connectionInfos({ followers, following: cId });
  const updateUserData = {
    ...user.toObject(),
    totalConnection: connections.following.length,
    connections,
  };

  if (updateUserData.microsites.length > 0) {
    const micrositeData = await micrositesInfos(updateUserData.microsites);
    updateUserData.microsites = micrositeData;
  }

  if (updateUserData.subscriber.length > 0) {
    const subscriberData = updateUserData.subscriber.map(async (item) => {
      const subscribe = await Subscriber.findById(item);
      return subscribe;
    });
    const subData = await Promise.all(subscriberData);
    updateUserData.subscriber = subData;
  }
  await setDataInRedis(user._id.toString(), updateUserData);
  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'User info updated',
    data: updateUserData,
  });
});

const updateUserWalletInfo = catchAsync(async (req, res) => {
  const { privyId, ethereumWallet, solanaWallet } = req.body;
  const email = req.params.email;

  // Find user by email
  const user = await User.findOne({ email });

  if (!user) {
    return res.status(404).json({
      state: 'error',
      message: 'User not found',
    });
  }

  // Prepare the update object only with missing fields
  const updateFields = {};

  if (!user.privyId && privyId) updateFields.privyId = privyId;
  if (!user.ethereumWallet && ethereumWallet)
    updateFields.ethereumWallet = ethereumWallet;
  if (!user.solanaWallet && solanaWallet)
    updateFields.solanaWallet = solanaWallet;

  // If no fields need updating, return success without update
  if (Object.keys(updateFields).length === 0) {
    return res.status(200).json({
      state: 'success',
      message: 'No new data to update',
      data: user,
    });
  }

  // Update user with only the missing fields
  const updatedUser = await User.findOneAndUpdate(
    { email },
    { $set: updateFields },
    { new: true, runValidators: true } // Return updated user & validate input
  );

  return res.status(200).json({
    state: 'success',
    message: 'User wallet info updated',
    data: updatedUser,
  });
});

const forgotPassword = async (req, res) => {
  const user = await User.findOne({ email: req.body.email });

  if (user) {
    const code = Math.floor(100000 + Math.random() * 900000);
    const currentDir = __dirname;
    // get the parent directory of the current directory
    const parentDir = path.resolve(currentDir, '..');

    try {
      const emailTemplate = await ejs.renderFile(
        path.join(parentDir, '/templates/password-reset.ejs'),
        {
          user_name: user.name,
          code,
        }
      );

      const msg = {
        to: req.body.email,
        from: 'SWOP <info@swopme.co>',
        subject: 'Account Password Reset',
        html: emailTemplate,
      };

      await sgMail.send(msg);
      return res.status(200).send({
        state: 'success',
        message: 'Password reset code sent to your email',
        code,
      });
    } catch (error) {
      return res.status(400).json({
        state: 'failed',
        message: 'Something went wrong',
      });
    }
  } else {
    return res.status(404).send({
      state: 'failed',
      message: 'User not found',
    });
  }
};

const resetPassword = catchAsync(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });

  if (user) {
    const hash = await bcrypt.hash(req.body.password, 10);
    user.password = hash;
    await user.save();
    return res.status(200).send({
      state: 'success',
      message: 'Password updated',
    });
  }
  return res.status(404).send({
    state: 'error',
    message: 'User not found',
  });
});

// @route   POST api/user/insights
// @desc    Get user insights
// @access  Private

const insights = async (req, res) => {
  const user = await User.findById(req.body._id);

  if (user) {
    const connections = await Connection.findOne({ userId: req.body._id });

    const totalConnection =
      (connections?.pId.length ?? 0) + (connections?.cId.length ?? 0) || 3;
    // last 30 days connection

    const priorDate = new Date(new Date().setDate(new Date().getDate() - 30));
    const p30 =
      connections?.cId.filter((el) => el.date && el.date >= priorDate) || [];
    const c30 =
      connections?.pId.filter((el) => el.date && el.date >= priorDate) || [];

    const taps = user.tap.filter((el) => el.timestamp >= last30days()) || [];

    const microsites = user.microsites.map(async (item) => {
      const info = await Microsite.findById(item._id).select(
        'name bio profilePic profileUrl totalTap connection'
      );

      return info;
    });

    const responseData = {
      redisCache: false,
      state: 'success',
      microsites: await Promise.all(microsites),
      last30daysTap: taps.length,
      lifeTimeTap: user.tap.length,
      last30daysConnection: p30.length + c30.length,
      lifetimeConnection: totalConnection,
    };

    return res.status(200).send(responseData);
  }
  return res.status(404).send({
    state: 'error',
    message: 'User not found',
  });
};

const withdrawReferral = catchAsync(async (req, res) => {
  const { error } = withdrawalValidation(req.body);

  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const { requestedBy, amount } = req.body;

  await Withdrawal.create({
    requestedBy,
    amount,
    payment_address: req.body.payment_address,
    payment_method: req.body.payment_method,
    payment_status: 'pending',
  });

  const user = await User.findById(requestedBy);
  if (user) {
    user.rewardAmount = 0;
    await user.save();

    const cachedResults = await getDataFromRedis(user._id.toString());
    if (cachedResults) {
      const userCache = JSON.parse(cachedResults);
      userCache.rewardAmount = 0;

      await setDataInRedis(user._id.toString(), userCache);
      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'Withdraw amount successfully',
        data: userCache,
      });
    }
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Withdraw amount successfully',
    data: user,
  });
});

const getMetadata = async (req, res) => {
  const result = await parser(req.body.url);
  return res.status(200).send({
    state: 'success',
    data: result,
  });
};

// const connectMicrosite = async (req, res) => {
//   const { error } = validateConnection(req.body); // validate data before connecting microsites
//   if (error)
//     return res.status(400).send({
//       state: 'failed',
//       message: error,
//     });

//   const { userId, lat, lng } = req.body;

//   let address = '';

//   const geocoder = NodeGeocoder({ provider: 'openstreetmap' });

//   const result = await geocoder.reverse({ lat, lon: lng });
//   if (result && result.length > 0) {
//     address = `${result[0].city}, ${result[0].country}`;
//   }

//   const currentTime = Date.now();

//   const childObj = {
//     _id: req.body.cId,
//     date: currentTime,
//     lat,
//     lng,
//     address,
//   };

//   const userObj = {
//     _id: userId,
//     date: currentTime,
//     lat,
//     lng,
//     address,
//   };

//   const updateResult = await Connection.findOneAndUpdate(
//     { userId },
//     { $push: { cId: childObj } },
//     { new: true }
//   );

//   const { pId, cId } = updateResult;
//   const connectionData = await connectionInfos({ pId, cId });

//   const user = await Connection.findOne({ userId: req.body.pId });
//   if (user) {
//     const parentUser = await User.findById(req.body.pId);
//     if (parentUser && parentUser.primaryMicrosite) {
//       //TODO: push to cid
//     }
//     const found = user.pId.some(
//       (item) => item?._id?.toString() === userObj._id.toString()
//     );
//     if (!found) {
//       user.pId.push({
//         ...userObj,
//         date: new Date(userObj.date), // Convert the date to a Date object
//       });
//       await user.save();
//     }
//   }
//   const cachedResults = await getDataFromRedis(userId);
//   if (cachedResults) {
//     const userCache = JSON.parse(cachedResults);
//     userCache.totalConnection =
//       connectionData.childConnection.length +
//       connectionData.parentConnection.length;
//     userCache.connections = connectionData;

//     await setDataInRedis(userId, userCache);
//     return res.status(200).send({
//       redisCache: true,
//       state: 'success',
//       message: 'Connect microsite successfully',
//       data: userCache,
//     });
//   }
//   return res.status(200).send({
//     redisCache: false,
//     state: 'success',
//     message: 'Connect microsite successfully',
//     data: connectionData,
//   });

//   // Connection.findOne({ userId })
//   //   .then((user) => {
//   //     user.cId.push(childObj);
//   //     user.save().then(async (user) => {
//   //       const cildConnection = user?.cId.map(async (item) => {
//   //         const info = await Microsite.findById(item._id)
//   //           .select(
//   //             'parentId name bio brandImg username profilePic backgroundImg gatedAccess gatedInfo pkPassUrl totalTap direct profileUrl qrcodeUrl info'
//   //           )
//   //           .populate('info.socialTop')
//   //           .populate('info.videoUrl')
//   //           .populate('info.socialLarge')
//   //           .populate('info.product')
//   //           .populate('info.infoBar')
//   //           .populate('info.contact');

//   //         const obj = {
//   //           account: info,
//   //           lat: item.lat,
//   //           lng: item.lng,
//   //           address: item.address,
//   //           date: item.date,
//   //           email: null,
//   //           phoneNumber: null,
//   //         };

//   //         return obj;
//   //       });

//   //       const microsites = await Promise.all(cildConnection);

//   //       const parentConnection = user?.pId.map(async (item) => {
//   //         const info = await User.findById(item._id);
//   //         const obj = {
//   //           account: info,
//   //           lat: item.lat,
//   //           lng: item.lng,
//   //           address: item.address,
//   //           date: item.date,
//   //           email: null,
//   //           phoneNumber: null,
//   //         };
//   //         return obj;
//   //       });

//   //       const parent = await Promise.all(parentConnection);

//   //       const connectionsList = {
//   //         childConnection: microsites,
//   //         parentConnection: parent,
//   //       };

//   //       Connection.findOne({ userId: pId }).then(async (pUser) => {
//   //         const found = pUser.pId.some(
//   //           (item) => item._id.toString() === userObj._id.toString()
//   //         );
//   //         if (!found) {
//   //           pUser.pId.push(userObj);
//   //           pUser.save().then(async (pUser) => {
//   //           });
//   //         }
//   //         if (cachedResults) {
//   //           userCache.connections = connectionsList;

//   //           await setDataInRedis(userId, userCache);
//   //           return res.status(200).send({
//   //             redisCache: true,
//   //             state: 'success',
//   //             message: 'Connect microsite successfully',
//   //             data: userCache,
//   //           });
//   //         } else {
//   //           return res.status(200).send({
//   //             redisCache: false,
//   //             state: 'success',
//   //             message: 'Connect microsite successfully',
//   //             data: connectionsList,
//   //           });
//   //         }
//   //       });
//   //     });
//   //   })
//   //   .catch((err) => {
//   //     return res
//   //       .status(422)
//   //       .json({ error: 'Something went wrong! Please try again' });
//   //   });
// };

const connectMicrosite = async (req, res) => {
  const { error } = validateConnection(req.body);

  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error,
    });
  }

  const { lat, lng, userId, pId, cId } = req.body;

  /*
  X connect to Y
  X is the connector
  Y is the connectee
  */

  const connectorUserId = userId;
  const connecteeUserId = pId;
  const connecteeMicrositeId = cId;

  const options = {
    provider: 'google',
    apiKey: 'AIzaSyDaERPmsWGDCk2MrKXsqkMfPkSu614Simk',
    formatter: null,
  };

  const geocoder = NodeGeocoder(options);

  try {
    const [result, connecteeConnection, connector, cachedResults] =
      await Promise.all([
        geocoder.reverse({ lat, lon: lng }),
        Connection.findOne({ userId: connecteeUserId }),
        User.findById(connectorUserId),
        getDataFromRedis(connectorUserId),
      ]);

    let address = '';
    if (result && result.length > 0) {
      address = `${result[0].city}, ${result[0].country}`;
    }

    const currentTime = Date.now();

    const connectObj = {
      _id: connecteeMicrositeId,
      date: currentTime,
      lat,
      lng,
      address,
    };

    const updateConnectorConnection = await Connection.findOneAndUpdate(
      { userId: connectorUserId },
      { $addToSet: { cId: connectObj } },
      { new: true }
    );

    if (updateConnectorConnection) {
      const connectionData = await connectionInfos({
        followers: updateConnectorConnection.followers,
        following: updateConnectorConnection.cId,
      });

      if (connecteeConnection && connector?.primaryMicrosite) {
        const found = connecteeConnection.cId.some(
          (item) =>
            item?._id?.toString() === connector.primaryMicrosite.toString()
        );

        if (!found) {
          const connecteeObj = {
            _id: connector.primaryMicrosite,
            date: currentTime,
            lat,
            lng,
            address,
          };
          connecteeConnection.cId.push(connecteeObj);
          await connecteeConnection.save();
        }
      }

      if (cachedResults) {
        const userCache = JSON.parse(cachedResults);
        userCache.totalConnection = connectionData.following.length;
        userCache.connections = connectionData;

        await setDataInRedis(connectorUserId, userCache);

        return res.status(200).send({
          redisCache: true,
          state: 'success',
          message: 'Connect microsite successfully',
          data: userCache,
        });
      }

      return res.status(200).send({
        redisCache: false,
        state: 'success',
        message: 'Connect microsite successfully',
        data: connectionData,
      });
    }

    return res.status(404).send({
      state: 'failed',
      message: 'User not found',
    });
  } catch (err) {
    console.error('Error in connectMicrosite:', err);
    return res.status(500).send({
      state: 'failed',
      message: 'Internal Server Error',
    });
  }
};

const getUser = catchAsync(async (req, res) => {
  const { notificationToken } = req.body;
  const token = req.headers.authorization?.split(' ')[1];
  const { user } = req;

  // // check Redis cache first
  // const userCache = await getDataFromRedis(user._id.toString());
  // if (userCache) {
  //   const cacheData = JSON.parse(userCache);
  //   return res.status(200).send({
  //     state: 'success',
  //     message: 'Successfully logged in',
  //     data: cacheData,
  //     token,
  //   });
  // }

  // Check subscription expiration and fetch transaction in one go
  const transaction =
    user.paymentInfo.subscribe.transactionData.length > 0
      ? await Transaction.findById(
          user.paymentInfo.subscribe.transactionData.slice(-1)[0]
        )
      : null;

  // Update premium status if necessary
  if (transaction?.receipt?.purchaseToken) {
    const currentTime = Date.now();
    const endDate = user.paymentInfo.subscribe.subscriptionEndDate;
    if (currentTime > endDate) {
      user.isPremiumUser = false;
      await user.save();
    }
  }

  // Update notification token if provided
  if (notificationToken) {
    user.notificationToken = notificationToken;
    await user.save();
  }

  // Fetch connections and microsite data concurrently
  const { followers, cId } = await Connection.findOne({ userId: user._id });
  const [connections, micrositeData] = await Promise.all([
    connectionInfos({ followers, following: cId }),
    user.microsites.length > 0
      ? micrositesInfos(user.microsites)
      : Promise.resolve([]),
  ]);

  // Fetch all subscribers in one go
  const subscriberData =
    user.subscriber.length > 0
      ? await Subscriber.find({ _id: { $in: user.subscriber } })
      : [];

  const kyc = await Kyc.findById(user._id);

  const updateUserInfo = {
    ...user.toObject(),
    totalConnection: connections.following.length,
    connections,
    transaction,
    microsites: micrositeData.filter(Boolean),
    ensName: micrositeData.find((item) => item.primary)?.ens,
    isPremiumUser: user.isPremiumUser,
    subscriber: subscriberData,
    kyc,
  };

  // Save updated user info to Redis
  await setDataInRedis(user._id.toString(), updateUserInfo);

  return res.status(200).send({
    state: 'success',
    message: 'Successfully logged in',
    data: updateUserInfo,
    token,
  });
});

const saveTransactionData = async (req, res) => {
  try {
    const { userId, receipt } = req.body;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).send({
        message: 'User not found',
        status: false,
      });
    }

    let receipt_;
    try {
      receipt_ = typeof receipt === 'string' ? JSON.parse(receipt) : receipt;
    } catch (parseError) {
      return res.status(400).send({
        message: 'Invalid receipt format',
        status: false,
      });
    }

    const subscriptionPrice = {
      testsubs1: '$4.99',
      testsubs2: '$49.99',
      swop_499_1m: '$4.99',
      swop_4999_1y: '$49.99',
    };

    receipt_ = {
      ...receipt_,
      price: subscriptionPrice[receipt_.productId] || '$0.00',
    };

    const subscriptionDurationInMonth = {
      testsubs1: 1,
      testsubs2: 12,
      swop_499_1m: 1,
      swop_4999_1y: 12,
    };

    const expireDate = createTimeStamps(
      receipt_.purchaseTime || 0,
      subscriptionDurationInMonth[receipt_.productId] || 1
    );

    const transactionInstance = await Transaction.create({
      userId,
      receipt: receipt_,
    });

    user.paymentInfo.subscribe.transactionData.push(transactionInstance._id);
    user.paymentInfo.subscribe.subscriptionStartDate =
      receipt_.purchaseTime || null;
    user.paymentInfo.subscribe.subscriptionEndDate = expireDate;
    user.isPremiumUser = true;

    await user.save();

    const userCache = await getDataFromRedis(user._id.toString());

    if (userCache) {
      const cacheData = JSON.parse(userCache);
      cacheData.isPremiumUser = true;
      await setDataInRedis(user._id.toString(), cacheData);

      return res.status(201).send({
        redisCache: true,
        state: true,
        message: 'User info updated',
        data: { ...cacheData, transaction: transactionInstance },
      });
    }

    return res.status(201).send({
      redisCache: false,
      state: true,
      message: 'User info updated',
      data: { ...user, transaction: transactionInstance },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).send({
      message: 'Internal server error',
      status: false,
    });
  }
};

// const saveTransactionData = async (req, res) => {
//   console.log('req.body', req.body);
//   const { userId, receipt, platform } = req.body;
//   // const subscriptionDurationInMonth = {
//   //   testsubs1: 1,
//   //   testsubs2: 12,
//   //   swop_499_1m: 1,
//   //   swop_4999_1y: 12,
//   // };
//   const subscriptionPrice = {
//     testsubs1: '$4.99',
//     testsubs2: '$49.99',
//     swop_499_1m: '$4.99',
//     swop_4999_1y: '$49.99',
//   };
//   try {
//     const user = await User.findById(userId);
//     let receipt_ =
//       typeof receipt === 'string' ? await JSON.parse(receipt) : receipt;
//     if (user) {
//       receipt_ = {
//         ...receipt_,
//         price: subscriptionPrice[receipt_.productId],
//       };
//       const transactionInstance = await Transaction.create({
//         userId,
//         receipt: receipt_,
//       });
//       let expireDate;
//       const subscriptionDurationInMonth = {
//         testsubs1: 1,
//         testsubs2: 12,
//         swop_499_1m: 1,
//         swop_4999_1y: 12,
//       };

//       if (platform === 'ios') {
//         const { expiresDateMs } = await validateIosSubscriptionReceipt(
//           transactionInstance.receipt?.purchaseToken ?? ''
//         );
//         console.log('🚀 ~ saveTransactionData ~ expiresDateMs:', expiresDateMs);

//         expireDate = expiresDateMs;
//       } else {
//         expireDate = createTimeStamps(
//           transactionInstance.receipt?.purchaseTime ?? 0,
//           subscriptionDurationInMonth[
//             transactionInstance.receipt?.productId ?? ''
//           ]
//         );
//       }

//       if (transactionInstance) {
//         user.paymentInfo.subscribe.transactionData.push(
//           transactionInstance._id
//         );

//         user.paymentInfo.subscribe.subscriptionStartDate =
//           transactionInstance.receipt?.purchaseTime ?? null;
//         user.paymentInfo.subscribe.subscriptionEndDate = expireDate;
//         user.isPremiumUser = true;
//         await user.save();
//         //changing on redis
//         const userCache = await getDataFromRedis(user._id.toString());

//         if (userCache) {
//           const cacheData = JSON.parse(userCache);
//           cacheData.isPremiumUser = true;

//           await setDataInRedis(user._id.toString(), cacheData);

//           return res.status(200).send({
//             redisCache: true,
//             state: true,
//             message: 'User info updated',
//             data: { ...cacheData, transaction: transactionInstance },
//           });
//         }
//         return res.status(200).send({
//           redisCache: false,
//           state: true,
//           message: 'User info updated',
//           data: { ...user, transaction: transactionInstance },
//         });
//       }
//     } else {
//       return res.status(400).send({
//         message: 'User not found',
//         status: false,
//       });
//     }
//   } catch (err) {
//     return res.status(400).send({
//       message: err,
//       status: false,
//     });
//   }
// };

const getSubscribers = catchAsync(async (req, res) => {
  const { userId } = req.params;
  const subscribers = await Subscriber.find({ parentId: userId });
  return res.status(200).send({
    state: 'success',
    data: subscribers,
  });
});

const deleteUser = catchAsync(async (req, res) => {
  const { userId } = req.body;

  const user = await User.findById(userId);
  if (!user) {
    return res.status(400).send({
      state: 'failed',
      message: 'User not found',
    });
  }

  user.microsites.map(async (item) => {
    const microsite = await Microsite.findById(item);
    if (microsite) {
      const { socialTop, socialLarge, infoBar, contact, product } =
        microsite.info;

      if (socialTop) {
        await SocialSmall.deleteMany({ _id: { $in: socialTop } });
      }
      if (socialLarge) {
        await SocialLarge.deleteMany({ _id: { $in: socialLarge } });
      }
      if (infoBar) {
        await InfoBar.deleteMany({ _id: { $in: infoBar } });
      }
      if (contact) {
        await Contact.deleteMany({ _id: { $in: contact } });
      }
      if (product) {
        await Product.deleteMany({ _id: { $in: product } });
      }

      await microsite.delete();
    }
  });

  user.subscriber.map(async (item) => {
    const subscriber = await Subscriber.findById(item);
    if (subscriber) {
      await subscriber.delete();
    }
  });

  await Connection.findOneAndDelete({ userId });

  // Create a new delete user document with the same _id as the user document
  const deleteUserAccount = new DeleteUser({
    _id: user._id,
    name: user.name,
    email: user.email,
    mobileNo: user.mobileNo,
    address: user.address,
    bio: user.bio,
    dob: user.dob,
    profilePic: user.profilePic,
    referralCode: user.referralCode,
    referralLink: user.referralLink,
    socialSignup: user.socialSignup,
    isPremiumUser: user.isPremiumUser,
    rewardAmount: user.rewardAmount,
    microsites: user.microsites,
    subscriber: user.subscriber,
    tap: user.tap,
    notificationToken: user.notificationToken,
    correlationId: user.correlationId,
    deleted: true,
    paymentInfo: user.paymentInfo,
  });

  // Save the delete user document
  await deleteUserAccount.save();

  // Delete the user document
  await User.deleteOne({ _id: user._id });

  return res.status(200).send({
    state: 'success',
    message: 'User deleted successfully',
  });
});

const deleteConnection = catchAsync(async (req, res) => {
  const { userId, connectionType, connectionId } = req.body;

  const connection = await Connection.findOne({ userId });
  if (connection) {
    if (connectionType === 'parent') {
      connection.pId = connection.pId.filter(
        (p) => p && p._id && p._id.toString() !== connectionId
      );
    } else {
      connection.cId = connection.cId.filter(
        (c) => c && c._id && c._id.toString() !== connectionId
      );
    }
    await connection.save();
    const cachedResults = await getDataFromRedis(userId);

    if (cachedResults) {
      const userCache = JSON.parse(cachedResults);
      userCache.totalConnection = connection.pId.length + connection.cId.length;
      userCache.connections = connection;

      await setDataInRedis(userId, userCache);
      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'Connection deleted successfully',
        data: userCache,
      });
    }
    return res.status(200).send({
      redisCache: false,
      state: 'success',
      message: 'Connection deleted successfully',
      data: connection,
    });
  }
  res.status(404).json({
    state: 'failed',
    message: 'User not found',
  });
});

module.exports = {
  checkUser,
  connectMicrosite,
  connectionInfos,
  micrositesInfos,
  forgotPassword,
  getMetadata,
  getUser,
  insights,
  login,
  saveTransactionData,
  resetPassword,
  sendMail,
  signup,
  socialLogin,
  updateUser,
  withdrawReferral,
  validateIosSubscriptionReceipt,
  getSubscribers,
  deleteUser,
  deleteConnection,
  updateUserWalletInfo,
};
