const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { PrivyClient } = require('@privy-io/server-auth');
const User = require('../../../models/User');
const Session = require('../../../models/Session');
const Audio = require('../../../models/Audio');
const Video = require('../../../models/Video');
const Subscriber = require('../../../models/Subscriber');

const Connection = require('../../../models/Connection');
const { v4: uuidv4 } = require('uuid');
const catchAsync = require('../../../utils/catchAsync');
const { connectionInfos } = require('../../../helper/connection');
const AppError = require('../../../utils/appError');
const { makeid } = require('../../../utils/string');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../../../config');
const { setDataInRedis } = require('../../../utils/redis');
const socialMediaServices = require('../../../services/socialMediaService');
const micrositeServices = require('../../../services/micrositeService');
const userServices = require('../../../services/userService');
const cron = require('node-cron');

const jwt = require('jsonwebtoken');
const WalletBalance = require('../../../models/WalletBalance');
const { getEvmTokens, getSplTokens } = require('../../../helper/wallet/token');

const userInfos = catchAsync(async (req, res) => {
  const { address } = req.params;
  console.log('req.body', req.body);

  const user = await User.findOne({ email: address });

  if (!user) {
    return res.status(404).json({ message: 'User not found', isNewUser: true });
  }

  // Generate auth token
  const token = jwt.sign({ _id: user._id }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  const session = new Session({ user: user._id, token, isActive: true });
  await session.save();

  const [connection, subscribers, microsites] = await Promise.all([
    Connection.findOne({ userId: user._id }),
    Subscriber.find({ _id: { $in: user.subscriber } }),
    micrositeServices.getAllMicrositesById(user.microsites),
  ]);

  const primaryMicrosite = microsites.find((item) => item.primary);
  const ensName = primaryMicrosite ? primaryMicrosite.ens : 'swop.id';

  const { followers, cId } = connection || { followers: [], cId: [] };

  const updateUser = {
    address: user.address,
    apt: user.apt,
    bio: user.bio,
    countryCode: user.countryCode,
    countryFlag: user.countryFlag,
    dob: user.dob,
    email: user.email,
    isPremiumUser: user.isPremiumUser,
    mobileNo: user.mobileNo,
    name: user.name,
    profilePic: user.profilePic,
    microsites,
    subscribers,
    followers: followers.length,
    following: cId.length,
    ensName,
    primaryMicrosite: user.primaryMicrosite,
    _id: user._id,
  };

  await setDataInRedis(user._id.toString(), updateUser);

  return res.status(200).json({
    success: true,
    message: 'User found',
    isNewUser: false,
    user: updateUser,
    token,
  });
});

const createUser = catchAsync(async (req, res) => {
  const {
    name,
    email,
    mobileNo,
    countryCode,
    countryFlag,
    apt,
    address,
    bio,
    dob,
    profilePic,
  } = req.body;

  const [password, uniqueid] = await Promise.all([
    bcrypt.hash(JWT_SECRET, 10),
    makeid(8),
  ]);

  const referrallink = `https://swopme.co/shop/${uniqueid}`;

  const newUser = await User.create({
    name,
    email,
    password,
    mobileNo,
    countryCode,
    countryFlag,
    apt,
    address,
    bio,
    dob,
    profilePic,
    referralCode: uniqueid,
    referralLink: referrallink,
    uniqueId: uniqueid,
    socialSignup: false,
    isPremiumUser: false,
    notificationToken: 'desktop',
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

  const token = jwt.sign({ _id: newUser._id }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  // Create session and connection in parallel
  // eslint-disable-next-line no-unused-vars
  const [session, connection] = await Promise.all([
    new Session({ user: newUser._id, token, isActive: true }).save(),
    new Connection({
      userId: newUser._id,
      cId: [],
      pId: [],
      followers: [],
    }).save(),
  ]);
  const { followers, cId } = connection;
  const connections = await connectionInfos({ followers, following: cId });

  const parentMicrosite = await micrositeServices.createParentMicrosite(
    newUser._id.toString(),
    newUser.name,
    newUser.bio,
    newUser.profilePic
  );

  const updateUser = {
    ...newUser.toObject(),
    primaryMicrosite: parentMicrosite._id,
    totalConnection: connections.following.length,
    connections,
    microsites: [parentMicrosite],
  };

  await setDataInRedis(newUser._id.toString(), updateUser);

  //  await sendMail({ name, email });

  // const message = {
  //   token: updateUser.notificationToken,
  //   notification: {
  //     title: 'Welcome to Swop',
  //     body: 'You have successfully signed up',
  //   },
  // };

  //  await sendPushNotification(message);

  return res.status(200).send({
    state: 'success',
    message: 'Successfully signed up',
    data: updateUser,
    token,
  });
});

const createSocial = catchAsync(async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { micrositeId, socialTop, socialLarge, infoBar, contact } = req.body;

    const social = await socialMediaServices.createParentMicrositeSocial(
      micrositeId,
      socialTop,
      socialLarge,
      infoBar,
      contact,
      session
    );

    await session.commitTransaction();

    return res.status(200).send({
      state: 'success',
      message: 'Successfully created social media entries',
      data: social,
    });
  } catch (error) {
    await session.abortTransaction();

    // If it's a WriteConflict, retry the operation
    if (error.errorLabels?.includes('TransientTransactionError')) {
      return createSocial(req, res); // Retry the operation
    }

    throw new AppError(
      error.message || 'Failed to create social media entries',
      500
    );
  } finally {
    session.endSession();
  }
});

const addSocial = catchAsync(async (req, res) => {
  const { contentType, micrositeId, ...socialData } = req.body;
  console.log('socialdata', req.body);

  const social = await socialMediaServices.createSocialMedia(
    contentType,
    micrositeId,
    socialData
  );

  res.status(200).json({
    status: 'success',
    message: `Successfully created ${contentType} social media`,
    data: social,
  });
});

const fetchMedia = catchAsync(async (req, res) => {
  const { audioList, videoList } = req.body;

  try {
    // Fetch audio entries
    const audioEntries = await Audio.find({ _id: { $in: audioList } });

    // Fetch video entries
    const videoEntries = await Video.find({ _id: { $in: videoList } });

    res.status(200).json({ audio: audioEntries, video: videoEntries });
  } catch (error) {
    console.error('Error fetching media data:', error);
    res.status(500).json({ error: 'Failed to fetch media data' });
  }
});

const deleteUser = catchAsync(async (req, res) => {
  const { email, id } = req.body;

  // Validate input
  if (!email || !id) {
    return res.status(400).json({
      message: 'Email and user ID are required',
    });
  }

  const privyClient = new PrivyClient(
    process.env.PRIVY_APP_ID,
    process.env.PRIVY_APP_SECRET
  );

  try {
    const user = await privyClient.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({
        message: 'User not found',
        user: null,
      });
    }

    const privyId = user.id;
    const deleteSwopUser = await userServices.deleteUser(id);

    if (!deleteSwopUser) {
      return res.status(500).json({
        message: 'Failed to delete user from Swop database',
      });
    }

    await privyClient.deleteUser(privyId);

    return res.status(200).json({
      message: 'Successfully Deleted User',
    });
  } catch (error) {
    console.error('User deletion error:', error);
    return res.status(500).json({
      message: 'An unexpected error occurred during user deletion',
      error: error.message,
    });
  }
});

// Schedule a task to run every minute
// 0 * * * * => 1 hour
// * * * * * => 1 minute

cron.schedule('0 0 * * *', async () => {
  try {
    const walletBalances = await WalletBalance.find({});

    for (const walletBalance of walletBalances) {
      const ICON_BASE_URL = 'https://app.apiswop.co/public/crypto-icons/';

      const ethAddress = walletBalance?.wallet?.ethAddress;
      const solAddress = walletBalance?.wallet?.solAddress;

      // Fetch token balances for all chains
      const [ethToken, polygonToken, baseToken, solanaToken] =
        await Promise.all([
          getEvmTokens(1, ethAddress, ICON_BASE_URL),
          getEvmTokens(137, ethAddress, ICON_BASE_URL),
          getEvmTokens(8453, ethAddress, ICON_BASE_URL),
          getSplTokens(solAddress, ICON_BASE_URL),
        ]);

      const result = [
        ...ethToken,
        ...polygonToken,
        ...baseToken,
        ...solanaToken,
      ];

      // Calculate total wallet value
      const totalWalletValue = result.reduce((total, item) => {
        const balance = parseFloat(item.balance) || 0;
        const price = parseFloat(item.data.price) || 0;
        return total + balance * price;
      }, 0);

      console.log(
        `User: ${walletBalance.userId} - Total Wallet Value: ${totalWalletValue}`
      );

      // Update the WalletBalance document by adding a new entry in balanceHistory
      await WalletBalance.findByIdAndUpdate(
        walletBalance._id,
        {
          $push: {
            balanceHistory: { amount: totalWalletValue },
          },
        },
        { new: true } // Ensure updated document is returned
      );
    }
  } catch (error) {
    console.error('Error updating wallet balances:', error);
  }
});

module.exports = {
  userInfos,
  createUser,
  createSocial,
  addSocial,
  fetchMedia,
  deleteUser,
};
