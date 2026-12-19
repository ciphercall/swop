const dotenv = require('dotenv');

dotenv.config();
const bcrypt = require('bcryptjs');
const path = require('path');
const jwt = require('jsonwebtoken');
const sgMail = require('@sendgrid/mail');
const { v4: uuidv4 } = require('uuid');

const ejs = require('ejs');

const { ethers } = require('ethers');
const NodeGeocoder = require('node-geocoder');
const User = require('../../models/User');
const Connection = require('../../models/Connection');

const Session = require('../../models/Session');
const { signupValidation } = require('../../utils/schemaValidation');
const catchAsync = require('../../utils/catchAsync');
const { setDataInRedis, getDataFromRedis } = require('../../utils/redis');

const { makeid } = require('../../utils/string');

const { createParentMicrosite } = require('./micrositeController');
const { sendPushNotification } = require('../v1/notificationController');
const { decryptMessage } = require('../../utils/string');
const getConversationPeerList = require('../../utils/getConversationPeerList');
const { validateConnection } = require('../../utils/schemaValidation');
const { connectionInfos } = require('../../helper/connection');
const { SEND_GRID_KEY, JWT_SECRET, JWT_EXPIRES_IN } = require('../../config');
const Kyc = require('../../models/Kyc');

sgMail.setApiKey(SEND_GRID_KEY);

//------------------ Total Unread Count For The User -------------------------------
const getTotalUnreadCount = async (req, res) => {
  const { encryptedPrivateKey } = req.body;

  if (!encryptedPrivateKey) {
    return res
      .status(400)
      .send({ message: 'encryptedPrivateKey body parameter is required' });
  }

  try {
    // Decrypt the private key using the decryptMessage function
    let privateKey = await decryptMessage(encryptedPrivateKey);

    // Verify the private key format
    if (!privateKey.startsWith('0x')) {
      privateKey = `0x${privateKey}`;
    }

    // Validate the length of the private key (should be 66 characters including '0x')
    if (privateKey.length !== 66) {
      throw new Error('Invalid private key length');
    }

    const wallet = new ethers.Wallet(privateKey);
    const walletAddress = wallet.address;

    // Fetch conversation list and unread counts
    const conversations = await getConversationPeerList.getConversationList(
      privateKey,
      walletAddress
    );

    // Calculate total unread count
    const totalUnreadCount = conversations.reduce(
      (acc, convo) => acc + convo.unreadCount,
      0
    );

    return res.status(200).send({ walletAddress, totalUnreadCount });
  } catch (error) {
    console.error('Error fetching total unread count:', error);
    return res.status(500).send({ message: 'Internal server error' });
  }
};

const sendMail = async ({ name, email }) => {
  const currentDir = __dirname;
  // get the parent directory of the current directory
  const parentDir = path.resolve(currentDir, '../..');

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

    return { state: 'success', message: 'Mail sent successfully' };
  } catch (error) {
    console.log('Error in sending mail', error);
    return { state: 'failed', message: 'Error in sending mail' };
  }
};

const signup = catchAsync(async (req, res) => {
  const {
    name,
    email,
    mobileNo,
    countryCode,
    countryFlag,
    address,
    apt,
    bio,
    dob,
    profilePic,
    socialSignup,
    isPremiumUser,
    notificationToken,
  } = req.body;
  console.log('req.body', req.body);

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

  const parentMicrosite = await createParentMicrosite({
    parentId: savedUser._id.toString(),
    name: savedUser.name,
    bio: savedUser.bio,
    profilePic: savedUser.profilePic,
  });

  const updateUser = {
    ...savedUser.toObject(),
    totalConnection: connections.following.length,
    connections,
    microsites: [parentMicrosite],
  };

  await setDataInRedis(savedUser._id.toString(), updateUser);
  await sendMail({ name, email });

  const message = {
    token: notificationToken,
    notification: {
      title: 'Welcome to Swop',
      body: 'You have successfully signed up',
    },
  };
  await sendPushNotification(message);

  return res.status(200).send({
    state: 'success',
    message: 'Successfully signed up',
    data: updateUser,
    parentMicrosite,
    token,
  });
});

const connectMicrosite = async (req, res) => {
  const { error } = validateConnection(req.body);

  if (error) {
    console.log('Error in connectMicrosite:', error);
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

    // Optional depending on the providers

    apiKey: 'AIzaSyDaERPmsWGDCk2MrKXsqkMfPkSu614Simk', // for Mapquest, OpenCage, APlace, Google Premier
    formatter: null, // 'gpx', 'string', ...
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
      { $push: { cId: connectObj } },
      { new: true }
    );

    if (updateConnectorConnection) {
      const connectionData = await connectionInfos({
        followers: updateConnectorConnection.followers,
        following: updateConnectorConnection.cId,
      });

      if (connecteeConnection) {
        if (connector && connector.primaryMicrosite) {
          const found = connecteeConnection.followers.some(
            (item) =>
              item?._id?.toString() === connector.primaryMicrosite.toString()
          );

          console.log('found', found);

          if (!found) {
            const connecteeObj = {
              _id: connector.primaryMicrosite,
              date: currentTime,
              lat,
              lng,
              address,
            };
            connecteeConnection.followers.push(connecteeObj);
            await connecteeConnection.save();
          }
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

const saveKycInfo = catchAsync(async (req, res) => {
  const {
    id,
    customer_id,
    email,
    full_name,
    kyc_link,
    kyc_status,
    persona_inquiry_type,
    rejection_reasons,
    tos_link,
    tos_status,
    type,
  } = req.body;

  try {
    // Check if KYC record already exists for this customer
    const existingKyc = await Kyc.findOne({ customer_id });

    if (existingKyc) {
      // Update existing record
      const updatedKyc = await Kyc.findOneAndUpdate(
        { customer_id },
        {
          id,
          email,
          full_name,
          kyc_link,
          kyc_status,
          persona_inquiry_type,
          rejection_reasons,
          tos_link,
          tos_status,
          type,
        },
        { new: true }
      );

      return res.status(200).json({
        status: 'success',
        message: 'KYC information updated successfully',
        data: updatedKyc,
      });
    }

    // Create new KYC record
    const newKyc = await Kyc.create({
      id,
      customer_id,
      email,
      full_name,
      kyc_link,
      kyc_status,
      persona_inquiry_type,
      rejection_reasons,
      tos_link,
      tos_status,
      type,
    });

    return res.status(201).json({
      status: 'success',
      message: 'KYC information saved successfully',
      data: newKyc,
    });
  } catch (error) {
    console.error('Error saving KYC information:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Error saving KYC information',
      error: error.message,
    });
  }
});

module.exports = {
  sendMail,
  signup,
  getTotalUnreadCount,
  connectMicrosite,
  saveKycInfo,
};
