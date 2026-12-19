const NodeGeocoder = require('node-geocoder');
const axios = require('axios');
const ethers = require('ethers');
const { PKPass } = require('passkit-generator');
const fs = require('file-system');
const mongoose = require('mongoose');
const Shopify = require('shopify-api-node');
const bcrypt = require('bcryptjs');
const Connection = require('../../models/Connection');
const Microsite = require('../../models/Microsite');
const User = require('../../models/User');
const QrcodeNFC = require('../../models/QrcodeNFC');
const Contact = require('../../models/Contact');
const InfoBar = require('../../models/InfoBar');
const Product = require('../../models/Product');
const SocialLarge = require('../../models/SocialLarge');
const SocialSmall = require('../../models/SocialSmall');
const Subscriber = require('../../models/Subscriber');
const Withdrawal = require('../../models/Withdrawal');
const Transaction = require('../../models/Transaction');
const DefaultConnection = require('../../models/DefaultConnection');
const DeleteUser = require('../../models/DeleteUser');
const UserCart = require('../../models/UserCart');

const { ETHEREUM_MAINNET_URL, POLYGON_MAINNET_URL } = require('../../config');

const catchAsync = require('../../utils/catchAsync');
const Blog = require('../../models/Blog');
const EnsDomain = require('../../models/EnsDomain');
const Audio = require('../../models/Audio');
const Video = require('../../models/Video');
const RedeemLink = require('../../models/RedeemLink');
const Referral = require('../../models/Referral');
const { SHOPIFY_SHOP_NAME, SHOPIFY_ACCESS_TOKEN } = require('../../config');
const { addSwopPoint } = require('../../services/micrositeService');
const {
  getPassOptions,
  getPassOverrides,
  getPassOutputPath,
  PASS_NOT_CONFIGURED_MESSAGE,
} = require('../../utils/passConfig');

const getMicrosite = async (req, res) => {
  const name = req.params.id.toLowerCase();

  const populateFields = [
    'info.socialTop',
    'info.videoUrl',
    'info.socialLarge',
    'info.product',
    'info.infoBar',
    'info.contact',
    'info.blog',
    'info.ensDomain',
    'info.audio',
    'info.video',
    'info.redeemLink',
    'info.referral',
    'info.marketPlace',
  ];
  let microsite;
  let userId;

  if (name.includes('.swop.id')) {
    microsite = await Microsite.find({ ens: name })
      .sort({ updatedAt: -1 })
      .limit(1)
      .select(
        'parentId name bio brandImg username profilePic backgroundImg gatedAccess gatedInfo pkPassUrl totalTap direct profileUrl info theme ens'
      )
      .populate(populateFields);

    if (microsite.length === 0) {
      return res.status(404).send({
        message: 'Microsite not found',
        data: null,
      });
    }

    microsite = microsite[0];
    userId = microsite.parentId; // Extract userId from the microsite's parentId
  } else {
    const username = name.replace(/[^\w\s]/gi, '');

    microsite = await Microsite.findOne({ username })
      .select(
        'parentId name bio brandImg username profilePic backgroundImg gatedAccess gatedInfo pkPassUrl totalTap direct profileUrl info theme ens'
      )
      .populate(populateFields);

    if (!microsite) {
      return res.status(404).send({
        message: 'Microsite not found',
        data: null,
      });
    }
    userId = microsite.parentId; // Extract userId from the microsite's parentId
  }

  const gatedInfo = {
    ...microsite.gatedInfo,
    error: false,
    title: '',
    description: '',
    image: '',
    openseaLink: '',
  };
  if (microsite.gatedAccess && microsite.gatedInfo) {
    const { contractAddress, tokenId, network } = microsite.gatedInfo;
    const isvalid = ethers.utils.isAddress(contractAddress);

    if (!isvalid) {
      gatedInfo.error = true;
    } else {
      const url = `${
        network === 'ethereum' ? ETHEREUM_MAINNET_URL : POLYGON_MAINNET_URL
      }/getNFTMetadata?contractAddress=${contractAddress}&tokenId=${tokenId}`;

      const response = await axios.get(url);
      const result = response.data;

      if (result.error) {
        gatedInfo.error = true;
      } else {
        gatedInfo.error = false;
        gatedInfo.title = result.title;
        gatedInfo.description = result.description;
        gatedInfo.image = result.media[0].gateway;
        gatedInfo.openseaLink = `https://opensea.io/assets/${network}/${contractAddress}/${tokenId}`;
      }
    }
  }

  // Fetch carted items for the user
  const cartItems = await UserCart.find({ userId }).populate(
    'collectionId templateId'
  );

  const updatedMicrosite = {
    ...microsite.toObject(),
    gatedInfo: { ...gatedInfo },
    cart: cartItems, // Add the carted items to the final response
  };

  return res.status(200).send({
    state: 'success',
    data: updatedMicrosite,
  });
};

const socialTapCount = catchAsync(async (req, res) => {
  const { socialType, socialId, parentId } = req.body;

  const modelMap = new Map([
    ['socialTop', SocialSmall],
    ['contact', Contact],
    ['product', Product],
    ['socialLarge', SocialLarge],
    ['infoBar', InfoBar],
    ['blog', Blog],
    ['ens', EnsDomain],
    ['audio', Audio],
    ['video', Video],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
  ]);

  const Model = modelMap.get(socialType);
  if (!Model) {
    return res.status(400).send({
      state: 'error',
      message: 'Invalid social type',
    });
  }

  const [social, user] = await Promise.all([
    Model.findById(socialId),
    User.findById(parentId),
  ]);

  if (social) {
    social.totalTap += 1;
    await social.save();
  }

  const tapArr = user?.tap || [];
  tapArr.push({
    type: socialType,
    id: socialId,
    timestamp: Date.now(),
  });
  user.tap = tapArr;
  await user?.save();

  console.log('Social tap count updated successfully');

  addSwopPoint({
    userId: parentId,
    pointType: 'Content Views on SmartSite',
    actionKey: 'launch-swop',
  });

  return res.status(200).send({
    state: 'success',
  });
});

const getQrInfo = async (req, res) => {
  const qrcode = await QrcodeNFC.findOne({ qrcodeID: req.params.id });
  if (qrcode) {
    return res.status(200).send({
      state: 'success',
      data: qrcode,
    });
  }
  return res.status(404).send({
    state: 'failed',
    data: null,
  });
};

const subscribe = async (req, res) => {
  const subscriber = new Subscriber({
    parentId: req.body.parentId,
    micrositeId: req.body.micrositeId,
    name: req.body.name,
    jobTitle: req.body.jobTitle,
    mobileNo: req.body.mobileNo,
    email: req.body.email,
    walletAddress: req.body.walletAddress,
    website: req.body.website,
  });

  const saveSubscriber = await subscriber.save();

  const updateUser = await User.findById(req.body.parentId);
  updateUser?.subscriber.push(saveSubscriber._id);
  await updateUser?.save();

  addSwopPoint({
    userId: req.body.parentId,
    pointType: 'Generating a Valid Lead',
    actionKey: 'launch-swop',
  });
  return res.status(200).send({
    state: 'success',
  });
};

const getAddressFromCoordinates = async (lat, lng) => {
  try {
    const options = {
      provider: 'google',

      // Optional depending on the providers

      apiKey: 'AIzaSyDaERPmsWGDCk2MrKXsqkMfPkSu614Simk', // for Mapquest, OpenCage, APlace, Google Premier
      formatter: null, // 'gpx', 'string', ...
    };
    const geocoder = NodeGeocoder(options);
    const result = await geocoder.reverse({ lat, lon: lng });
    console.log('hit 3');
    if (result && result.length > 0) {
      return `${result[0].city}, ${result[0].country}`;
    }
    return '';
  } catch (error) {
    console.log('error from geocoder', error.message);
    return '';
  }
};

const addUserToParentConnection = async (pId, userObj) => {
  const user = await Connection.findOne({ userId: pId });
  if (user) {
    const found = user.pId.some(
      (item) => item._id.toString() === userObj._id.toString()
    );
    if (!found) {
      user.pId.push(userObj);
      await user.save();
    }
  }
};

const connect = catchAsync(async (req, res) => {
  try {
    const { email, pId, cId, lat, lng } = req.body;

    const connectUser = await User.findOne({ email });

    if (!connectUser) {
      return res.status(404).send({ state: 'user not found' });
    }

    const userId = connectUser._id;
    const address = await getAddressFromCoordinates(lat, lng);
    const currentTime = Date.now();

    const childObj = {
      _id: cId,
      date: currentTime,
      lat,
      lng,
      address,
    };

    const userObj = {
      _id: userId,
      date: currentTime,
      lat,
      lng,
      address,
    };

    await Connection.findOneAndUpdate(
      { userId },
      { $push: { cId: childObj } },
      { new: true }
    );

    await addUserToParentConnection(pId, userObj);
    return res.status(200).send({ state: 'success' });
  } catch (error) {
    console.error('error from connect', error);
    return res.status(500).send({ state: 'failed', error: error.message });
  }
});

const referral = async (req, res) => {
  const withdraw = await Withdrawal.find().populate(
    'requestedBy',
    'name email mobileNo address profilePic rewardAmount referralCode referralLink isPremiumUser createdAt'
  );
  return res.status(200).send({
    state: 'success',
    data: withdraw,
  });
};

const subscribers = async (req, res) => {
  const subscriber = await Subscriber.find()
    .populate(
      'parentId',
      'name email mobileNo address bio dob profilePic referralCode referralLink isPremiumUser createdAt'
    )
    .populate('micrositeId', 'name bio username profileUrl');
  return res.status(200).send({
    state: 'success',
    data: subscriber,
  });
};

const dashboard = catchAsync(async (req, res) => {
  const transactionData = await Transaction.find({});
  const microsites = await Microsite.find({});

  const users = await User.find().select(
    'name email mobileNo address bio dob profilePic tap rewardAmount paymentInfo referralCode referralLink isPremiumUser createdAt'
  );

  const withdraw = await Withdrawal.find({}).populate(
    'requestedBy',
    'name email mobileNo address profilePic rewardAmount referralCode referralLink isPremiumUser paymentInfo createdAt'
  );

  const defaultConnection = await DefaultConnection.find({}).populate(
    'childId'
  );

  // sorting default connection by rank number
  const sortedDefaultConnection = defaultConnection.sort(
    (a, b) => a.rank - b.rank
  );

  // Define the current month
  const currentMonth = new Date().getMonth() + 1;

  // Flatten the referral data to an array of referral objects
  const referralData = users.flatMap(
    (userData) => userData.paymentInfo.referral
  );

  const totalTap = users.flatMap((userData) => userData.tap);
  const monthlyTap = totalTap.filter(
    (tap) => new Date(tap.timestamp).getMonth() + 1 === currentMonth
  );

  // Filter referral data by current month and group by user
  const referralDataByUser = referralData
    .filter(
      (referralValue) =>
        new Date(referralValue.date).getMonth() + 1 === currentMonth
    )
    .reduce((result, referralValue) => {
      const user = users.find((userData) =>
        userData.paymentInfo.referral.some(
          (userReferral) => userReferral.id === referralValue.id
        )
      );
      if (result[user._id]) {
        // eslint-disable-next-line no-param-reassign
        result[user._id].total += referralValue.amount;
      } else {
        // eslint-disable-next-line no-param-reassign
        result[user._id] = {
          _id: user?._id,
          name: user?.name,
          profilePic: user?.profilePic,
          total: referralValue.amount,
        };
      }
      return result;
    }, {});

  let topReferralEarner;
  if (Object.keys(referralDataByUser).length > 0) {
    // Find the user with the highest total referral amount
    topReferralEarner = Object.values(referralDataByUser).reduce(
      (result, referralItem) =>
        referralItem.total > result.total ? referralItem : result,
      { total: 0 }
    );
  }

  return res.status(200).send({
    state: 'success',
    data: {
      transactionData,
      users,
      withdraw,
      microsites,
      defaultConnection: sortedDefaultConnection,
      topReferralEarner,
      totalTap: monthlyTap.length,
    },
  });
});

const addDefaultConnection = catchAsync(async (req, res) => {
  const { childId, lat, lng, address } = req.body;
  const isExist = await DefaultConnection.findOne({ childId });
  if (!isExist) {
    const defaultConnection = await DefaultConnection.find({});

    const connection = await DefaultConnection.create({
      childId,
      date: Date.now(),
      lat,
      lng,
      address,
      rank: defaultConnection.length + 1,
    });
    const microsite = await Microsite.findById(childId);
    if (microsite) {
      connection.childId = microsite;
    }
    return res.status(200).json({
      state: 'success',
      data: connection,
    });
  }
  return res.status(400).json({
    state: 'User Already Exist',
  });
});

const deleteDefaultConnection = catchAsync(async (req, res) => {
  const { id } = req.params;
  const defaultConnection = await DefaultConnection.findById(id);
  if (defaultConnection) {
    // decrement rank of all connections with rank greater than this connection
    await DefaultConnection.updateMany(
      { rank: { $gt: defaultConnection.rank } },
      { $inc: { rank: -1 } }
    );

    await defaultConnection.remove();
    const newDefaultConnection = await DefaultConnection.find({}).populate(
      'childId'
    );
    return res.status(200).json({
      state: 'success',
      data: newDefaultConnection,
    });
  }
  return res.status(404).json({
    state: 'failed',
    data: null,
  });
});

const updateinfo = async (req, res) => {
  const update = await Connection.collection.updateMany(
    {},
    {
      $set: {
        pId: [],
        cId: [],
      },
    }
  );

  return res.status(200).json({
    state: 'success',
    data: update,
  });
};

const removeInfo = async (req, res) => {
  const update = await User.collection.updateMany(
    {},
    {
      $unset: {
        paymentinfo: 1,
      },
    }
  );
  return res.status(200).json({
    state: 'success',
    data: update,
  });
};

const addInfo = async (req, res) => {
  const update = await User.collection.updateMany(
    {},
    {
      $set: {
        deleted: false,
      },
    }
  );
  return res.status(200).json({
    state: 'success',
    data: update,
  });
};

const updateDefaultConnectionRank = catchAsync(async (req, res) => {
  const defaultConnections = req.body;
  const defaultConnectionIds = defaultConnections.map(
    (defaultConnection) => defaultConnection._id
  );

  const defaultConnectionsFromDb = await DefaultConnection.find({
    _id: { $in: defaultConnectionIds },
  });

  const defaultConnectionsRank = defaultConnectionsFromDb.map(
    (defaultConnection) => defaultConnection.rank
  );

  const defaultConnectionsToUpdate = defaultConnections.map(
    (defaultConnection) => ({
      _id: defaultConnection._id,
      rank: defaultConnectionsRank[
        defaultConnectionIds.indexOf(defaultConnection._id)
      ],
    })
  );
  await Promise.all(
    defaultConnectionsToUpdate.map((defaultConnection) =>
      DefaultConnection.findByIdAndUpdate(
        defaultConnection._id,
        { rank: defaultConnection.rank },
        { new: true }
      )
    )
  );
  const newDefaultConnections = await DefaultConnection.find({}).populate(
    'childId'
  );
  return res.status(200).json({
    state: 'success',
    data: newDefaultConnections,
  });
});

const defaultConnections = async (req, res) => {
  const { childId, lat, lng, address } = req.body;
  const totalDefaultConnections = await DefaultConnection.find({});

  const connection = await DefaultConnection.create({
    childId,
    date: Date.now(),
    lat,
    lng,
    address,
    rank: totalDefaultConnections.length + 1,
  });
  return res.status(200).json({
    state: 'success',
    data: connection,
  });
};

const updateWithdrawRequest = async (req, res) => {
  const { id, userId } = req.body;
  const withdraw = await Withdrawal.findById(id);
  if (withdraw) {
    withdraw.payment_status = 'paid';
    await withdraw.save();
    const user = await User.findById(userId);
    if (user) {
      const withdrawObj = {
        id: withdraw._id,
        amount: withdraw.amount,
        date: Date.now(),
      };

      user.rewardAmount -= withdraw.amount;
      user.paymentInfo?.referral.push(withdrawObj);
      await user.save();
    }
    const allWithdrawal = await Withdrawal.find({}).populate(
      'requestedBy',
      'name email mobileNo address profilePic rewardAmount referralCode referralLink isPremiumUser paymentInfo createdAt'
    );
    return res.status(200).json({
      state: 'success',
      data: allWithdrawal,
    });
  }
  return res.status(404).json({
    state: 'failed',
    data: null,
  });
};

const getNftMetadata = catchAsync(async (req, res) => {
  const { contractAddress, tokenId, network } = req.params;

  const isvalid = ethers.utils.isAddress(contractAddress);

  if (!isvalid) {
    return res.status(400).send({
      message: 'failed',
      result: 'Invalid contract address',
    });
  }

  const url = `${
    network === 'ethereum' ? ETHEREUM_MAINNET_URL : POLYGON_MAINNET_URL
  }/getNFTMetadata?contractAddress=${contractAddress}&tokenId=${tokenId}`;

  const config = {
    method: 'get',
    url,
  };

  const response = await axios(config);
  const result = response.data;

  if (result.error) {
    return res.status(400).send({
      message: 'failed',
      result: result.error,
    });
  }

  return res.status(200).send({
    message: 'success',
    result: {
      title: result.title,
      description: result.description,
      image: result.media[0].gateway,
      openseaLink: `https://opensea.io/assets/${network}/${contractAddress}/${tokenId}`,
    },
  });
});

const isTokenHolder = catchAsync(async (req, res) => {
  const { walletAddress, contractAddress, network } = req.params;

  const baseUrl =
    network === 'ethereum' ? ETHEREUM_MAINNET_URL : POLYGON_MAINNET_URL;

  const split = baseUrl.split('/');

  const url = `https://${split[2]}/nft/v2/${split[4]}/isHolderOfCollection?wallet=${walletAddress}&contractAddress=${contractAddress}`;

  const config = {
    method: 'get',
    url,
  };

  const response = await axios(config);
  const result = response.data;

  return res.status(200).send({
    message: 'success',
    result: {
      ...result,
      errorText: result.isHolderOfCollection
        ? ''
        : `This NFT isn't in your wallet, please click the purchase access to add it.`,
    },
  });
});

const getMicrositeQR = async (req, res) => {
  const qrcodeNFc = await QrcodeNFC.findOne({ qrcodeID: req.params.id });
  if (qrcodeNFc) {
    const microsite = await Microsite.findById(qrcodeNFc.micrositeId)
      .populate('info.socialTop')
      .populate('info.videoUrl')
      .populate('info.socialLarge')
      .populate('info.product')
      .populate('info.infoBar')
      .populate('info.contact')
      .populate('info.blog')
      .populate('info.ensDomain')
      .populate('info.audio')
      .populate('info.video')
      .populate('info.redeemLink')
      .populate('info.referral');

    if (microsite) {
      let tap = microsite.totalTap;
      tap += 1;
      Microsite.findOneAndUpdate(
        { username: req.params.id },
        { $set: { totalTap: tap } },
        (err, result) => {
          if (err) console.log(err);
        }
      );

      const user = await User.findById(microsite.parentId);

      const tapObj = {
        type: 'microsite',
        id: microsite._id,
        timestamp: Date.now(),
      };
      user?.tap.push(tapObj);
      await user?.save();

      return res.status(200).send({
        state: 'success',
        data: microsite,
      });
    }
  }
  return res.status(404).send({
    state: 'failed',
    data: null,
  });
};

const customPass = async (req, res) => {
  try {
    const passOptions = getPassOptions();
    if (!passOptions) {
      return res.status(503).send({
        state: 'failed',
        message: PASS_NOT_CONFIGURED_MESSAGE,
      });
    }

    const pass = await PKPass.from(
      passOptions,
      getPassOverrides({
        // keys to be added or overridden
        serialNumber: 'AAGH44625236dddaffbda',
        foregroundColor: 'rgb(255, 255, 255)',
        backgroundColor: 'rgb(100, 149, 237)',
      })
    );

    pass.primaryFields.push({
      key: 'event',
      label: 'NAME',
      value: 'Jane Doe',
    });

    pass.secondaryFields.push({
      key: 'loc',
      label: 'EMAIL',
      value: 'jane.doe@example.com',
    });

    pass.backFields.push({
      key: 'website',
      label: 'Visit Swop Website',
      value: 'https://swopme.co',
    });

    pass.setBarcodes({
      message: 'https://swopme.co',
      format: 'PKBarcodeFormatQR',
      messageEncoding: 'iso-8859-1',
    });

    const buffer = pass.getAsBuffer();
    await fs.promises.writeFile(getPassOutputPath(), buffer);

    return res.status(200).send({
      state: 'success',
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).send({
      state: 'failed',
      message: err.message,
    });
  }
};

const updateUserToPremium = catchAsync(async (req, res) => {
  const { userId } = req.body;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).send({
      state: 'failed',
      message: 'User not found',
    });
  }

  user.paymentInfo.subscribe.transactionData.push(
    new mongoose.Types.ObjectId('643cd9aa43e8e9f893bfd536')
  );

  // timestamp of the current date
  const currentDate = Date.now();
  const startDate = new Date(currentDate).getTime();
  const endDate = new Date(currentDate).setFullYear(
    new Date(currentDate).getFullYear() + 1
  );

  user.paymentInfo.subscribe.subscriptionStartDate = startDate;
  user.paymentInfo.subscribe.subscriptionEndDate = endDate;
  user.isPremiumUser = true;
  await user.save();

  return res.status(200).send({
    state: 'success',
  });
});

const getSwopProducts = catchAsync(async (req, res) => {
  const shopify = new Shopify({
    shopName: SHOPIFY_SHOP_NAME,
    accessToken: SHOPIFY_ACCESS_TOKEN,
  });

  const products = await shopify.product.list();
  const swopProducts = products.map((product) => ({
    id: product.id,
    title: product.title,
    description: product.body_html,
    image: product.images[0].src,
    price: product.variants[0].price,
    link: `https://swopme.co/products/${product.handle}`,
  }));

  return res.status(200).send({
    state: 'success',
    data: swopProducts,
  });
});

const deleteUserFromWeb = catchAsync(async (req, res) => {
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

  await Connection.findOneAndDelete({ userId: user._id });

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

const updateQRcodeNfc = async (req, res) => {
  try {
    const qrcodeNfc = await QrcodeNFC.find({
      micrositeId: { $ne: null },
    });

    // set micrositeUrl to null for all qrcodeNfc
    // await QrcodeNFC.updateMany({}, { micrositeUrl: null, micrositeId: null });

    return res.status(200).send({
      state: 'success',
      data: qrcodeNfc,
    });
  } catch (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.message,
    });
  }
};

module.exports = {
  getQrInfo,
  subscribe,
  connect,
  socialTapCount,
  getMicrosite,
  referral,
  subscribers,
  dashboard,
  addInfo,
  updateinfo,
  removeInfo,
  defaultConnections,
  addDefaultConnection,
  deleteDefaultConnection,
  updateWithdrawRequest,
  updateDefaultConnectionRank,
  getNftMetadata,
  isTokenHolder,
  getMicrositeQR,
  customPass,
  updateUserToPremium,
  getSwopProducts,
  deleteUserFromWeb,
  updateQRcodeNfc,
};
