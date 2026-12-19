const cloudinary = require('cloudinary').v2;
const { PKPass } = require('passkit-generator');
const fs = require('file-system');
const axios = require('axios');
const qrStyle = require('../../utils/customQrData');

const catchAsync = require('../../utils/catchAsync');
const AppError = require('../../utils/appError');
const {
  getDataFromRedis,
  setDataInRedis,
  setDataInRedisWithDuration,
} = require('../../utils/redis');
const { makeid, randomNumber, decryptMessage } = require('../../utils/string');
const {
  getPassOptions,
  getPassOverrides,
  getPassOutputPath,
  PASS_NOT_CONFIGURED_MESSAGE,
} = require('../../utils/passConfig');
const RedeemLink = require('../../models/RedeemLink');
const { uploadToNFTStorage } = require('../../helper/NFTStorageHandler');

const {
  micrositeValidation,
  socialValidation,
  infoBarValidation,
  contactValidation,
  productValidation,
  subscriberValidation,
  updateProductValidation,
  updateContactValidation,
  updateInfoBarValidation,
  updateSocialValidation,
  bypassValidation,
  usernameValidation,
  updateBlogValidation,
  createBlogValidation,
  createMarketPlaceValidation,
  createMarketPlaceLocalValidation
} = require('../../utils/schemaValidation');

const {
  createMarketPlaceEntry,
} = require('../../helper/microsite/marketPlaceService');

const {
  createMarketPlaceEntryLocal
} = require('../../helper/microsite/marketPlaceServiceLocal');


const { generateAndEncodeQrCode } = require('../../helper/microsite/qrcode');
const {
  fetchEnsData,
  getEnsDataByAddress,
} = require('../../helper/microsite/ens');

const Microsite = require('../../models/Microsite');
const User = require('../../models/User');
const SocialSmall = require('../../models/SocialSmall');
const SocialLarge = require('../../models/SocialLarge');
const InfoBar = require('../../models/InfoBar');
const Product = require('../../models/Product');
const Contact = require('../../models/Contact');
const EmbedVideo = require('../../models/EmbedVideo');
const Subscriber = require('../../models/Subscriber');
const Url = require('../../models/Url');
const QrcodeNFC = require('../../models/QrcodeNFC');
const EnsDomain = require('../../models/EnsDomain');
const Blog = require('../../models/Blog');
const Audio = require('../../models/Audio');
const Video = require('../../models/Video');
const DefaultConnection = require('../../models/DefaultConnection');
const { getBatchesEnsName } = require('../../utils/getConversationPeerList');
const Referral = require('../../models/Referral');
const {
  deleteSocial,
  createSocial,
  updateSocial,
  profileUrl,
  prepareMicrositeData,
} = require('../../helper/microsite');

const { getConversationList } = require('../../utils/getConversationPeerList');
const { getMicrositeByEns } = require('../../helper/wallet/microsite');
const MicrositeQRCode = require('../../models/MicrositeQrCode');
const { isClaimed } = require('../../helper/wallet/transfer/evm');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

const { ENS_GATEWAY_URL, ENS_DOMAIN } = process.env;

const createMicrosite = catchAsync(async (req, res) => {
  const { error } = micrositeValidation(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  const { ens, parentId, primary } = req.body;

  const UserProfileUrl = await profileUrl(req.body.name);

  const qrstyleData = { ...qrStyle, data: UserProfileUrl.currentUrl };
  const qrcode = await generateAndEncodeQrCode(qrstyleData);

  const micrositeData = prepareMicrositeData(req.body, UserProfileUrl, qrcode);

  if (ens) {
    const ensData = await fetchEnsData(ens);
    if (!ensData) throw new Error('Ens name not found');
    Object.assign(micrositeData, ensData);
  }

  // Find parent user
  const parentUser = await User.findById(parentId);
  if (!parentUser) return res.status(404).send('Parent user not found');

  // Retrieve cached data
  const cachedResults = await getDataFromRedis(parentUser._id.toString());
  const cachedData = cachedResults
    ? JSON.parse(cachedResults)
    : { microsites: [] };

  // Handle primary microsite logic
  const currentPrimary = cachedData.microsites.find((el) => el.primary);

  if (primary && currentPrimary && !ens) {
    micrositeData.ens = currentPrimary.ens;
    micrositeData.ethAddress = currentPrimary.ethAddress;
    micrositeData.ensData = currentPrimary.ensData;
  }

  // Create and save new microsite
  const microsite = new Microsite(micrositeData);
  const saveMicrosite = await microsite.save();

  // Update parent user's microsite list
  parentUser.microsites.push(saveMicrosite._id);

  const overLayImage =
    'https://res.cloudinary.com/dziyri2ge/image/upload/v1733291723/qr-logo_mwasoz_rovk45.png';

  // Add qrcode data to micrositeQrcode model
  const newQr = new MicrositeQRCode({
    microsite: saveMicrosite._id,
    qrCodeUrl: UserProfileUrl.currentUrl,
    qrDotColor: qrStyle.dotsOptions.color,
    qrCodeSvgName: 'style1',
    overLayImage: overLayImage,
    backgroundColor: qrStyle.backgroundOptions.color,
  });
  await newQr.save();

  saveMicrosite.qrCodeStyle = newQr;

  if (primary && currentPrimary) {
    parentUser.primaryMicrosite = saveMicrosite._id;
    await Microsite.findOneAndUpdate(
      { _id: currentPrimary._id },
      { $set: { primary: false, ens: '', ethAddress: '', ensData: null } }
    );

    const currentPrimaryIndex = cachedData.microsites.findIndex(
      (el) => el._id === currentPrimary._id
    );

    if (currentPrimaryIndex !== -1) {
      cachedData.microsites[currentPrimaryIndex] = {
        ...currentPrimary,
        primary: false,
        ens: '',
        ethAddress: '',
        ensData: null,
      };
    }
  }

  await parentUser.save();
  // Update cached data and respond
  cachedData.microsites.push(saveMicrosite);
  await setDataInRedis(parentUser._id.toString(), cachedData);

  return res.status(200).send({
    redisCache: Boolean(cachedData),
    state: 'success',
    message: 'Successfully create microsite',
    data: cachedData || saveMicrosite,
  });
});

const createParentMicrosite = async ({ parentId, name, bio, profilePic }) => {
  const UserProfileUrl = await profileUrl(name);

  const qrstyleData = { ...qrStyle, data: UserProfileUrl.currentUrl };

  const qrcode = await generateAndEncodeQrCode(qrstyleData);

  const micrositeInfo = {
    parentId,
    name,
    bio: bio || 'bio',
    profilePic: profilePic || `${randomNumber(1, 40)}`,
    backgroundImg: '7',
    brandImg: '',
    gatedAccess: false,
    gatedInfo: {
      contractAddress: '',
      eventLink: '',
      network: 'ethereum',
      tokenId: '',
    },
    theme: true,
    primary: true,
    web3enabled: false,
  };
  const micrositeData = prepareMicrositeData(
    micrositeInfo,
    UserProfileUrl,
    qrcode
  );
  const microsite = new Microsite(micrositeData);
  const saveMicrosite = await microsite.save();

  const parentUser = await User.findById(parentId);
  if (parentUser) {
    parentUser.microsites.push(saveMicrosite._id);
    parentUser.primaryMicrosite = saveMicrosite._id;
    await parentUser.save();
  }

  const overLayImage =
    'https://res.cloudinary.com/dziyri2ge/image/upload/v1733291723/qr-logo_mwasoz_rovk45.png';

  // Add qrcode data to micrositeQrcode model
  const newQr = new MicrositeQRCode({
    microsite: saveMicrosite._id,
    qrCodeUrl: UserProfileUrl.currentUrl,
    qrDotColor: qrStyle.dotsOptions.color,
    qrCodeSvgName: 'style1',
    overLayImage,
    backgroundColor: qrStyle.backgroundOptions.color,
  });
  await newQr.save();

  saveMicrosite.qrCodeStyle = newQr;

  return saveMicrosite;
};

const updateMicrosite = catchAsync(async (req, res, next) => {
  const { _id, ens, primary } = req.body;

  // Validate input
  if (!_id) {
    return next(new AppError('Microsite Id is required', 400));
  }

  // Find microsite and validate
  const microsite = await Microsite.findById(_id);
  if (!microsite) {
    return next(new AppError(`Microsite Id: ${_id} not found`, 404));
  }

  // Retrieve and parse user cache
  const cachedResults = await getDataFromRedis(microsite.parentId);
  if (!cachedResults) {
    return next(new AppError('User cache not found', 404));
  }

  const userCache = JSON.parse(cachedResults);
  const micrositesCopy = [...userCache.microsites]; // Create a copy to prevent direct mutation

  // Find current primary microsite
  const currentPrimaryIndex = micrositesCopy.findIndex((el) => el.primary);
  const currentPrimary =
    currentPrimaryIndex !== -1 ? micrositesCopy[currentPrimaryIndex] : null;

  // Validate primary microsite change
  if (primary && currentPrimary) {
    // Prevent removing the only primary microsite
    if (
      currentPrimaryIndex !== -1 &&
      micrositesCopy.filter((el) => el.primary).length === 1 &&
      !primary
    ) {
      return next(new AppError('At least one primary website required', 400));
    }
  }

  // Find the microsite in cache
  const micrositeIndex = micrositesCopy.findIndex((el) => el._id === _id);
  if (micrositeIndex === -1) {
    return next(new AppError('Microsite not found in user cache', 404));
  }

  // Prepare request data
  let requestData = { ...req.body };

  try {
    // Fetch ENS data if ENS is provided
    if (ens) {
      const ensData = await fetchEnsData(ens);
      if (!ensData) {
        return next(new AppError('ENS name not found', 400));
      }
      requestData = { ...requestData, ensData };
    }

    // Handle primary microsite change
    if (primary && currentPrimary && currentPrimary._id !== _id) {
      // Update the previous primary microsite
      await Microsite.findOneAndUpdate(
        { _id: currentPrimary._id },
        {
          $set: {
            ens: '',
            ethAddress: '',
            ensData: null,
            primary: false,
          },
        }
      );

      // Update cache for the previous primary microsite
      micrositesCopy[currentPrimaryIndex] = {
        ...currentPrimary,
        primary: false,
        ens: '',
        ethAddress: '',
        ensData: null,
      };
    }

    // Update microsite in database
    await Microsite.findOneAndUpdate(
      { _id },
      { $set: requestData },
      { new: true }
    );

    // Update cache for the current microsite
    micrositesCopy[micrositeIndex] = {
      ...micrositesCopy[micrositeIndex],
      ...requestData,
    };

    // Update user's primary microsite if needed
    if (primary) {
      const user = await User.findById(microsite.parentId);
      if (user) {
        user.primaryMicrosite = _id;
        await user.save();
      }
    }

    // Update Redis cache
    await setDataInRedis(microsite.parentId, {
      ...userCache,
      microsites: micrositesCopy,
    });

    return res.status(200).json({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: { ...userCache, microsites: micrositesCopy },
    });
  } catch (err) {
    return next(new AppError(`Error updating microsite: ${err.message}`, 500));
  }
});

const deleteMicrosite = catchAsync(async (req, res, next) => {
  const microsite = await Microsite.findById(req.body._id);

  if (microsite.primary) {
    return next(new AppError('Primary microsite cannot be deleted', 400));
  }

  if (!microsite) {
    return next(new AppError(`Microsite Id: ${req.body._id} not found`, 404));
  }
  try {
    const user = await User.findById(microsite.parentId);
    if (user) {
      const filterMicrosite = user.microsites.filter(
        (item) => item.toString() !== microsite._id.toString()
      );
      user.microsites = filterMicrosite;
      await user.save();
    }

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

    await Url.deleteOne({ slug: microsite.username });

    await microsite.delete();

    try {
      if (microsite.parentId) {
        const cachedResults = await getDataFromRedis(
          microsite.parentId.toString()
        );
        const microCache = JSON.parse(cachedResults);

        const filterUserCache = microCache.microsites.filter(
          (item) => item._id.toString() !== req.body._id.toString()
        );

        microCache.microsites = filterUserCache;
        await setDataInRedis(microsite.parentId.toString(), microCache);

        return res.status(200).send({
          redisCache: true,
          state: 'success',
          message: 'Microsite deleted',
          data: microCache,
        });
      }

      return res.status(200).send({
        redisCache: false,
        state: 'success',
        message: 'Microsite deleted',
        data: user,
      });
    } catch (err) {
      return res.status(200).send({
        redisCache: false,
        state: 'success',
        message: 'Microsite deleted',
        data: user,
      });
    }
  } catch (err) {
    return next(new AppError(`Error deleting microsite: ${err.message}`, 500));
  }
});

const addParentMicrositeSocial = catchAsync(async (req, res) => {
  const { socialSmall, socialLarge, infoBar, contact, micrositeId } = req.body;

  const microsite = await Microsite.findById(micrositeId);
  if (!microsite) {
    return res.status(400).send({
      state: 'failed',
      message: 'Microsite not found',
    });
  }

  if (microsite.parentId) {
    const cachedResults = await getDataFromRedis(microsite.parentId.toString());
    const updateCache = cachedResults ? JSON.parse(cachedResults) : null;

    if (socialSmall.length > 0) {
      const socialSmallArray = socialSmall.map((item) => ({
        micrositeId,
        name: item.name,
        value: item.value,
        url: item.url,
        iconName: item.iconName,
        iconPath: item.iconPath,
        group: item.group,
        active: false,
      }));

      const savedSocialSmall = await SocialSmall.insertMany(socialSmallArray);

      await Microsite.findOneAndUpdate(
        {
          _id: micrositeId,
        },
        {
          $push: {
            'info.socialTop': {
              $each: savedSocialSmall.map((item) => item._id),
            },
          },
        }
      );

      if (updateCache) {
        const micrositeIndex = updateCache.microsites.findIndex(
          (el) => el._id === microsite?._id.toString()
        );

        if (micrositeIndex >= 0) {
          updateCache.microsites[micrositeIndex].info.socialTop.push(
            ...savedSocialSmall
          );
          await setDataInRedis(microsite.parentId.toString(), updateCache);
        }
      }
    }

    if (socialLarge.length > 0) {
      const socialLargeArray = socialLarge.map((item) => ({
        micrositeId,
        name: item.name,
        value: item.value,
        url: item.url,
        iconName: item.iconName,
        iconPath: item.iconPath,
        group: item.group,
        active: false,
      }));

      const savedSocialLarge = await SocialLarge.insertMany(socialLargeArray);

      await Microsite.findOneAndUpdate(
        {
          _id: micrositeId,
        },
        {
          $push: {
            'info.socialLarge': {
              $each: savedSocialLarge.map((item) => item._id),
            },
          },
        }
      );

      if (updateCache) {
        const micrositeIndex = updateCache.microsites.findIndex(
          (el) => el._id === microsite?._id.toString()
        );

        if (micrositeIndex >= 0) {
          updateCache.microsites[micrositeIndex].info.socialLarge.push(
            ...savedSocialLarge
          );
          await setDataInRedis(microsite.parentId.toString(), updateCache);
        }
      }
    }

    if (infoBar.length > 0) {
      const infoBarArray = infoBar.map((item) => ({
        micrositeId,
        active: false,
        title: item.title,
        link: item.link,
        description: item.description,
        iconName: item.iconName,
        iconPath: item.iconPath,
        group: item.group,
      }));

      const savedInfoBar = await InfoBar.insertMany(infoBarArray);

      await Microsite.findOneAndUpdate(
        {
          _id: micrositeId,
        },
        {
          $push: {
            'info.infoBar': { $each: savedInfoBar.map((item) => item._id) },
          },
        }
      );

      if (updateCache) {
        const micrositeIndex = updateCache.microsites.findIndex(
          (el) => el._id === microsite?._id.toString()
        );

        if (micrositeIndex >= 0) {
          updateCache.microsites[micrositeIndex].info.infoBar.push(
            ...savedInfoBar
          );
          await setDataInRedis(microsite.parentId.toString(), updateCache);
        }
      }
    }

    if (contact.length > 0) {
      const contactArray = contact.map((item) => ({
        micrositeId,
        active: false,
        name: item.name,
        mobileNo: item.mobileNo,
        email: item.email,
        address: item.address,
        websiteUrl: item.websiteUrl,
      }));

      const savedContact = await Contact.insertMany(contactArray);

      await Microsite.findOneAndUpdate(
        {
          _id: micrositeId,
        },
        {
          $push: {
            'info.contact': { $each: savedContact.map((item) => item._id) },
          },
        }
      );

      if (updateCache) {
        const micrositeIndex = updateCache.microsites.findIndex(
          (el) => el._id === microsite?._id.toString()
        );

        if (micrositeIndex >= 0) {
          updateCache.microsites[micrositeIndex].info.contact.push(
            ...savedContact
          );
          await setDataInRedis(microsite.parentId.toString(), updateCache);
        }
      }
    }

    return res.status(200).send({
      state: 'success',
      message: 'Successfully add social',
      data: updateCache,
    });
  }
});

const createSocialSmall = catchAsync(async (req, res) => {
  //validate data before creating small social icon
  const { error } = socialValidation(req.body);
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const { micrositeId, name, value, url, iconName, iconPath, group } = req.body;
  const socialObj = {
    micrositeId,
    name,
    value,
    url,
    iconName,
    iconPath,
    group,
    active: false,
  };

  const addSocial = await createSocial('socialTop', micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create Social small`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateSocialSmall = catchAsync(async (req, res) => {
  //validate data before updating small social icon
  const { error } = updateSocialValidation(req.body);
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const { _id, micrositeId, name, value, url, iconName, iconPath, group } =
    req.body;

  const socialObj = {
    name,
    value,
    url,
    iconName,
    iconPath,
    group,
  };

  const socialType = 'socialTop';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteSocialSmall = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('socialTop', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createSocialLarge = catchAsync(async (req, res) => {
  //validate data before creating small social icon
  const { error } = socialValidation(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  const { micrositeId, name, value, url, iconName, iconPath, group } = req.body;

  const socialObj = {
    micrositeId,
    name,
    value,
    url,
    iconName,
    iconPath,
    group,
    active: false,
  };

  const addSocial = await createSocial('socialLarge', micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create Social small`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateSocialLarge = catchAsync(async (req, res) => {
  const { error } = updateSocialValidation(req.body); //validate data before updating large social icon
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const { _id, micrositeId, name, value, url, iconName, iconPath, group } =
    req.body;

  const socialObj = {
    name,
    value,
    url,
    iconName,
    iconPath,
    group,
  };

  const socialType = 'socialLarge';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteSocialLarge = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('socialLarge', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createInfoBar = catchAsync(async (req, res) => {
  console.log(' req.body', req.body);
  const { error } = infoBarValidation(req.body);
  console.log('🚀 ~ createInfoBar ~ error:', error);
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });

  const {
    micrositeId,
    title,
    link,
    buttonName,
    description,
    iconName,
    iconPath,
    group,
  } = req.body;

  const socialObj = {
    micrositeId,
    active: false,
    title,
    link,
    buttonName,
    description,
    iconName,
    iconPath,
    group,
  };

  const addSocial = await createSocial('infoBar', micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create Social small`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateInfoBar = catchAsync(async (req, res) => {
  const { error } = updateInfoBarValidation(req.body); //validate data before updating info bar
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const {
    _id,
    micrositeId,
    title,
    link,
    description,
    iconName,
    buttonName,
    iconPath,
    group,
  } = req.body;

  const socialObj = {
    title,
    link,
    description,
    iconName,
    iconPath,
    group,
    buttonName,
  };

  const socialType = 'infoBar';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteInfoBar = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('infoBar', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createContact = catchAsync(async (req, res) => {
  const { error } = contactValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const { micrositeId, name, mobileNo, email, address, websiteUrl } = req.body;

  const socialObj = {
    micrositeId,
    active: false,
    name,
    mobileNo,
    email,
    address,
    websiteUrl,
  };

  const socialType = 'contact';

  const addSocial = await createSocial(socialType, micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create ${socialType}`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateContact = catchAsync(async (req, res) => {
  const { error } = updateContactValidation(req.body); // validate data before updating contact
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const { _id, name, mobileNo, email, address, websiteUrl, micrositeId } =
    req.body;

  const socialObj = {
    name,
    mobileNo,
    email,
    address,
    websiteUrl,
  };

  const socialType = 'contact';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteContact = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('contact', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createProduct = catchAsync(async (req, res) => {
  const { error } = productValidation(req.body); //validate data before creating product
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });

  const {
    micrositeId,
    title,
    price,
    description,
    imageUrl,
    paymentUrl,
    currency,
  } = req.body;

  const socialObj = {
    micrositeId,
    active: false,
    title,
    price,
    description,
    imageUrl,
    paymentUrl,
    currency,
  };

  const socialType = 'product';

  const addSocial = await createSocial(socialType, micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create ${socialType}`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateProduct = catchAsync(async (req, res) => {
  const { error } = updateProductValidation(req.body); // validate data before updating a product
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const {
    _id,
    micrositeId,
    title,
    price,
    description,
    imageUrl,
    paymentUrl,
    currency,
  } = req.body;

  const socialObj = {
    title,
    price,
    imageUrl,
    description,
    paymentUrl,
    currency,
  };

  const socialType = 'product';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteProduct = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('product', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createEmbed = catchAsync(async (req, res) => {
  const { micrositeId, link, type } = req.body;

  const socialObj = {
    micrositeId,
    videoUrl: link,
    type,
  };

  const socialType = 'embedVideo';

  try {
    const addSocial = await createSocial(socialType, micrositeId, socialObj);

    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create ${socialType}`,
      data: addSocial.data,
    });
  } catch (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.message,
    });
  }
});

const updateEmbed = catchAsync(async (req, res) => {
  // validate data before updating a product
  // const { error } = updateVideoValidation(req.body);
  // if (error)
  //   return res.status(400).send({
  //     state: 'validation failed',
  //     message: error,
  //   });

  const { _id, micrositeId, link, type } = req.body;

  const socialObj = {
    videoUrl: link,
    type,
  };

  const socialType = 'embedVideo';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteEmbed = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('embedVideo', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createBlog = catchAsync(async (req, res) => {
  const { title, headline, description, micrositeId, image } = req.body;
  const { error } = createBlogValidation(req.body);
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const socialObj = {
    title,
    description,
    micrositeId,
    image,
    headline,
  };

  const socialType = 'blog';

  const addSocial = await createSocial(socialType, micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create ${socialType}`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateBlog = catchAsync(async (req, res) => {
  const { error } = updateBlogValidation(req.body);
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const { _id, micrositeId, title, headline, description, image } = req.body;

  const socialObj = {
    title,
    headline,
    description,
    image,
  };

  const socialType = 'blog';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteBlog = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('blog', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createEnsDomain = catchAsync(async (req, res) => {
  const { domain, micrositeId } = req.body;

  const split_domain = domain.split('.');

  const apiUrl = `${ENS_GATEWAY_URL}/get/${split_domain[0]}.${ENS_DOMAIN}`;

  try {
    const response = await axios.get(apiUrl);
    const { data } = response;
    if (data) {
      const socialObj = {
        micrositeId,
        domain: `${split_domain[0]}.${ENS_DOMAIN}`,
        address: data.owner,
        ensData: data,
      };

      const socialType = 'ens';

      const addSocial = await createSocial(socialType, micrositeId, socialObj);

      if (addSocial) {
        return res.status(200).send({
          redisCache: addSocial.redisCache,
          state: 'success',
          message: `Successfully create ${socialType}`,
          data: addSocial.data,
        });
      }

      return res.status(400).send({
        state: 'failed',
        message: 'Microsite not found',
      });
    }
  } catch (error) {
    console.log('🚀 ~ createEnsDomain ~ error:', error);
    return res.status(404).json({ state: 'failed', message: 'ENS not found' });
  }
});

const updateEnsDomain = catchAsync(async (req, res) => {
  const { _id, micrositeId, domain } = req.body;
  const apiUrl = `${ENS_GATEWAY_URL}/get/${domain}`;

  try {
    const response = await axios.get(apiUrl);
    if (response.data.owner) {
      const socialObj = {
        domain,
        address: response.data.owner,
        ensData: response.data,
      };

      const socialType = 'ens';

      const updateInfo = await updateSocial(
        socialType,
        _id,
        micrositeId,
        socialObj
      );

      if (updateInfo) {
        return res.status(200).send({
          redisCache: updateInfo.redisCache,
          state: 'success',
          message: `Successfully update ${socialType} social icon`,
          data: updateInfo.data,
        });
      }

      return res.status(400).send({
        state: 'failed',
        message: 'Microsite or social not found',
      });
    }
  } catch (error) {
    return res.status(404).json({ state: 'failed', message: 'ENS not found' });
  }
});

const deleteEnsDomain = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('ens', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createAudio = catchAsync(async (req, res) => {
  const { name, micrositeId, coverPhoto, file } = req.body;

  // Validate the inputs
  if (!file) {
    return res.status(400).send({
      state: 'failed',
      message: 'File URL is required',
    });
  }

  if (!coverPhoto) {
    return res.status(400).send({
      state: 'failed',
      message: 'Cover photo URL is required',
    });
  }

  const socialObj = {
    micrositeId,
    name,
    coverPhoto,
    fileUrl: file,
  };

  const socialType = 'audio';

  const addSocial = await createSocial(socialType, micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully created ${socialType}`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateAudio = catchAsync(async (req, res) => {
  const { _id, micrositeId, name, coverPhoto, file } = req.body;

  if (!_id) {
    return res.status(400).send({
      state: 'failed',
      message: 'Audio ID is required',
    });
  }

  const socialObj = {
    name,
  };

  if (coverPhoto) {
    socialObj.coverPhoto = coverPhoto;
  }

  if (file) {
    socialObj.fileUrl = file;
  }

  const socialType = 'audio';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully updated ${socialType}`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or audio not found',
  });
});

const deleteAudio = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('audio', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createVideo = catchAsync(async (req, res) => {
  const { title, file, micrositeId } = req.body;
  try {
    let fileUrl;

    if (req.file) {
      // Convert from upload/filename.mp4 to buffer
      const buffer = fs.readFileSync(req.file.path);

      fileUrl = await uploadToNFTStorage(
        buffer,
        req.file.originalname,
        req.file.mimetype
      );

      if (!fileUrl) {
        // Delete the uploaded file after processing
        fs.unlink(req.file.path, (err) => {
          if (err) {
            console.error('Error deleting file:', err);
          } else {
            console.log('File deleted successfully');
          }
        });
        return res.status(400).json({
          state: 'failed',
          message: 'Uploading file failed',
        });
      }

      // Delete the uploaded file after processing
      fs.unlink(req.file.path, (err) => {
        if (err) {
          console.error('Error deleting file:', err);
        } else {
          console.log('File deleted successfully');
        }
      });
    } else {
      fileUrl = file;
    }

    const socialObj = {
      micrositeId,
      title,
      link: fileUrl,
    };

    const socialType = 'video';

    const addSocial = await createSocial(socialType, micrositeId, socialObj);

    if (addSocial) {
      return res.status(200).send({
        redisCache: addSocial.redisCache,
        state: 'success',
        message: `Successfully created ${socialType}`,
        data: addSocial.data,
      });
    }
  } catch (error) {
    return res.status(400).json({
      state: 'failed',
      message: 'Uploading file failed',
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateVideo = catchAsync(async (req, res) => {
  const { _id, micrositeId, title, file } = req.body;
  let fileUrl;
  if (req.file) {
    // convet from upload/filename.mp4 to buffer
    const buffer = fs.readFileSync(req.file.path);
    fileUrl = await uploadToNFTStorage(
      buffer,
      req.file.originalname,
      req.file.mimetype
    );

    if (!fileUrl) {
      // Delete the uploaded file after processing
      fs.unlink(req.file.path, (err) => {
        if (err) {
          console.error('Error deleting file:', err);
        } else {
          console.log('File deleted successfully');
        }
      });
      return res.status(400).json({
        state: 'failed',
        message: 'Uploading file failed',
      });
    }
  } else {
    fileUrl = file;
  }
  // Delete the uploaded file after processing
  // Only attempt to delete the file if req.file is defined
  if (req.file) {
    fs.unlink(req.file.path, (err) => {
      if (err) {
        console.error('Error deleting file:', err);
      } else {
        console.log('File deleted successfully');
      }
    });
  }
  const socialObj = {
    title,
    link: fileUrl,
  };

  const socialType = 'video';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteVideo = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('video', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createRedeemLink = catchAsync(async (req, res) => {
  const {
    tokenType,
    network,
    imageUrl,
    link,
    mintName,
    mintLimit,
    amount,
    symbol,
    description,
    micrositeId,
    tokenUrl,
    evmLink,
  } = req.body;

  console.log('🚀 ~ createRedeemLink ~ req.body', req.body);

  const socialObj = {
    micrositeId,
    tokenType,
    network,
    imageUrl,
    link,
    mintName,
    mintLimit,
    amount,
    symbol,
    description,
    tokenUrl,
    evmLink,
  };

  const socialType = 'redeemLink';

  try {
    const addSocial = await createSocial(socialType, micrositeId, socialObj);
    if (!addSocial) {
      return res.status(400).send({
        state: 'failed',
        message: 'Add redeem link failed',
      });
    }

    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create ${socialType}`,
      data: addSocial.data,
    });
  } catch (error) {
    console.log('🚀 ~ createRedeemLink ~ error:', error);
    return res.status(400).send({
      state: 'failed',
      message: error.message,
    });
  }
});

const updateRedeemLink = catchAsync(async (req, res) => {
  const {
    _id,
    micrositeId,
    tokenType,
    network,
    imageUrl,
    link,
    mintName,
    mintLimit,
    amount,
    symbol,
    description,
    tokenUrl,
  } = req.body;

  const socialObj = {
    tokenType,
    network,
    imageUrl,
    link,
    mintName,
    mintLimit,
    amount,
    symbol,
    description,
    tokenUrl,
  };

  const socialType = 'redeemLink';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: `Successfully update ${socialType} social icon`,
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteRedeemLink = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;
  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('redeemLink', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createReferral = catchAsync(async (req, res) => {
  const { micrositeId, referralCode, buttonName, description } = req.body;

  const socialObj = {
    micrositeId,
    referralCode,
    buttonName,
    description,
  };

  const socialType = 'referral';

  const addSocial = await createSocial(socialType, micrositeId, socialObj);

  if (addSocial) {
    return res.status(200).send({
      redisCache: addSocial.redisCache,
      state: 'success',
      message: `Successfully create ${socialType}`,
      data: addSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const updateReferral = catchAsync(async (req, res) => {
  const { _id, micrositeId, referralCode, buttonName, description } = req.body;

  const socialObj = {
    referralCode,
    buttonName,
    description,
  };

  const socialType = 'referral';

  const updateInfo = await updateSocial(
    socialType,
    _id,
    micrositeId,
    socialObj
  );

  if (updateInfo) {
    return res.status(200).send({
      redisCache: updateInfo.redisCache,
      state: 'success',
      message: 'Info updated',
      data: updateInfo.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const deleteReferral = catchAsync(async (req, res) => {
  const { _id, micrositeId } = req.body;

  if (!_id || !micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }
  const removeSocial = await deleteSocial('referral', _id, micrositeId);

  if (removeSocial) {
    return res.status(200).send({
      redisCache: removeSocial.redisCache,
      state: 'success',
      message: `Delete social of microsite: ${micrositeId}`,
      data: removeSocial.data,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite or social not found',
  });
});

const createSubscriber = catchAsync(async (req, res) => {
  const { error } = subscriberValidation(req.body); //validate data before creating subscriber
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });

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
  if (updateUser) {
    updateUser?.subscriber.push(saveSubscriber._id);
    await updateUser?.save();

    const cachedResults = await getDataFromRedis(updateUser._id.toString());
    if (cachedResults) {
      const userCache = JSON.parse(cachedResults);
      userCache.subscriber.push(saveSubscriber);

      await setDataInRedis(updateUser._id.toString(), userCache);
      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'subscribe successfully',
        data: userCache,
      });
    }

    return res.status(200).send({
      redisCache: false,
      state: 'success',
      message: 'Subscribe successfully',
      data: saveSubscriber,
    });
  }
});

const tapCounter = catchAsync(async (req, res, next) => {
  const { parentId, micrositeId, isSocial, socialTypes, socialId } = req.body;
  const user = await User.findById(parentId);
  user?.tap.push({
    type: socialTypes,
    id: socialId,
    timestamp: Date.now(),
  });

  await user?.save();

  const microsite = await Microsite.findById(micrositeId);

  if (!microsite) {
    return next(new AppError(`Microsite Id: ${micrositeId} not found`, 404));
  }

  microsite.totalTap += 1;
  await microsite?.save();

  if (isSocial) {
    const socialTypesToModel = {
      socialTop: SocialSmall,
      socialLarge: SocialLarge,
      infoBar: InfoBar,
      contact: Contact,
      product: Product,
      videoUrl: EmbedVideo,
      video: Video,
      audio: Audio,
      blog: Blog,
      ens: EnsDomain,
      redeemLink: RedeemLink,
      referral: Referral,
    };
    const Model = socialTypesToModel[socialTypes];
    const social = await Model.findById(socialId);

    social.totalTap += 1;
    await social?.save();
  }

  res.status(200).send({
    state: 'success',
    message: 'Tap counter updated',
    data: user,
  });
});

const bypassOnOff = catchAsync(async (req, res, next) => {
  // validate data before updating a product
  const { error } = bypassValidation(req.body);

  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });
  const { micrositeId, socialTypes, socialId, status } = req.body;

  const microsite = await Microsite.findOne({ _id: micrositeId });

  if (!microsite) {
    return next(new AppError(`Microsite Id: ${micrositeId} not found`, 404));
  }
  const socialTypesToModel = {
    socialTop: SocialSmall,
    socialLarge: SocialLarge,
    infoBar: InfoBar,
    contact: Contact,
    product: Product,
    videoUrl: EmbedVideo,
    video: EmbedVideo,
    blog: Blog,
    ens: EnsDomain,
    redeemLink: RedeemLink,
  };
  // If microsite exist and direct is true, turn off bypass
  if (microsite.direct) {
    const Model = socialTypesToModel[microsite.direct.socialTypes];
    const social = await Model.findById(microsite.direct.socialId);
    if (social) {
      social.active = false;
      await social?.save();
    }

    microsite.direct = null;
    await microsite.save();
  }

  // If active status is true
  if (status) {
    // set social active status true
    const Model = socialTypesToModel[socialTypes];
    const social = await Model.findById(socialId);

    if (!social) {
      return next(new AppError(`Social Id: ${socialId} not found`, 404));
    }
    social.active = true;
    await social?.save();
    // update microsite direct info
    microsite.direct = {
      socialTypes,
      socialId,
    };
    await microsite.save();
  }

  if (microsite.parentId) {
    const cachedResults = await getDataFromRedis(microsite.parentId.toString());
    if (cachedResults) {
      const userCache = JSON.parse(cachedResults);
      const micrositeIndex = userCache.microsites.findIndex(
        (el) => el._id === micrositeId
      );

      const info = await Microsite.findById(micrositeId)
        .select(
          'parentId name bio brandImg username profilePic backgroundImg gatedAccess gatedInfo pkPassUrl totalTap direct profileUrl qrcodeUrl info theme ens ethAddress ensData primary web3enabled'
        )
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

      userCache.microsites[micrositeIndex] = info;
      await setDataInRedis(microsite.parentId.toString(), userCache);
      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'BypassUpdate updated',
        data: userCache,
      });
    }

    return res.status(200).send({
      redisCache: false,
      state: 'success',
      message: 'Bypass updated',
      data: microsite,
    });
  }
});

const addPKPass = catchAsync(async (req, res) => {
  const microsite = await Microsite.findById(req.body._id);

  if (microsite) {
    microsite.pkPassUrl = req.body.passurl;
    await microsite.save();

    if (microsite.parentId) {
      const cachedResults = await getDataFromRedis(
        microsite?.parentId.toString()
      );

      if (cachedResults) {
        const userCache = JSON.parse(cachedResults);
        const micrositeIndex = userCache.microsites.findIndex(
          (el) => el._id === req.body._id
        );

        userCache.microsites[micrositeIndex].pkPassUrl = req.body.passurl;
        await setDataInRedis(microsite.parentId.toString(), userCache);
        return res.status(200).send({
          redisCache: true,
          state: 'success',
          message: 'Pkpass updated',
          data: userCache,
        });
      }
    }

    return res.status(200).send({
      redisCache: false,
      state: 'success',
      message: 'Pkpass updated',
      data: microsite,
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const createQrCode = catchAsync(async (req, res) => {
  const options = req.body.qrStyleData;
  console.log('options', options);
  const currentUrl = req.body.currentUrl;

  const qrCodeSvgName = req.body.qrCodeSvgName ?? 'style1';
  const overLayImage = options?.image ?? '';
  const qrstyleData = {
    ...options,
    data: currentUrl,
    width: 550,
    height: 550,
    margin: 50,
  };

  const qrcode = await generateAndEncodeQrCode(qrstyleData);

  Microsite.findOneAndUpdate(
    { _id: req.body.micrositeId },
    { $set: { qrcodeUrl: qrcode } },
    { new: true },
    async (err, microsite) => {
      // console.log('qrcode save');
      if (err) {
        return res.status(400).send({
          state: 'failed',
          message: err,
        });
      }

      const isNewMicrositeQrAvailable = await MicrositeQRCode.findOne({
        microsite: req.body.micrositeId,
      });

      console.log('isNewMicrositeQrAvailable', isNewMicrositeQrAvailable);

      if (isNewMicrositeQrAvailable?.qrCodeUrl) {
        console.log('hit isNewMicrositeQrAvailable');

        MicrositeQRCode.findOneAndUpdate(
          { microsite: req.body.micrositeId },
          {
            $set: {
              qrDotColor: options.dotsOptions.color,
              backgroundColor: options.backgroundOptions.color,
              qrCodeSvgName,
              overLayImage,
            },
          },
          { new: true, upsert: true },
          async (err, qrCode) => {
            // console.log('qrcode microsite');
            if (err) {
              return res.status(400).send({
                state: 'failed',
                message: err,
              });
            }

            // console.log('qrcode', qrCode);

            // console.log('microsite', microsite);
            if (microsite && microsite.parentId) {
              const cachedResults = await getDataFromRedis(
                microsite.parentId.toString()
              );

              if (cachedResults) {
                const userCache = JSON.parse(cachedResults);
                const micrositeIndex = userCache.microsites.findIndex(
                  (el) => el._id === req.body.micrositeId
                );

                userCache.microsites[micrositeIndex].qrcodeUrl =
                  microsite?.qrcodeUrl;
                userCache.microsites[micrositeIndex].qrCodeStyle = qrCode;
                await setDataInRedis(microsite.parentId.toString(), userCache);

                return res.status(200).send({
                  redisCache: true,
                  state: 'success',
                  message: 'Qr code created',
                  data: userCache,
                });
              }
              return res.status(200).send({
                redisCache: true,
                state: 'success',
                message: 'Qr code created',
                data: microsite,
              });
            }
          }
        );
      } else {
        console.log('hit not isNewMicrositeQrAvailable');
        const newMicrositeQr = new MicrositeQRCode({
          // microsite: req.body.micrositeId,
          // qrDotColor: req.body.qrStyleData.dotsOptions.color,
          // backgroundColor: req.body.qrStyleData.backgroundOptions.color,
          // qrCodeSvgName: req.body.qrCodeSvgName ?? 'style1',
          // overLayImage: req.body.qrStyleData.image ?? '',
          // Add any other necessary fields here
          microsite: req.body.micrositeId,
          qrCodeUrl: currentUrl,
          qrDotColor: options.dotsOptions.color ?? 'black',
          qrCodeSvgName: qrCodeSvgName ?? 'style1',
          overLayImage: overLayImage,
          backgroundColor: options.backgroundOptions.color ?? '#ffffff',
        });
        await newMicrositeQr.save(); // Save the new document to the database

        console.log('created');

        async (err, qrCode) => {
          // console.log('qrcode microsite');
          if (err) {
            return res.status(400).send({
              state: 'failed',
              message: err,
            });
          }

          // console.log('qrcode', qrCode);

          console.log('microsite lol', microsite);
          if (microsite && microsite.parentId) {
            const cachedResults = await getDataFromRedis(
              microsite.parentId.toString()
            );

            if (cachedResults) {
              const userCache = JSON.parse(cachedResults);
              const micrositeIndex = userCache.microsites.findIndex(
                (el) => el._id === req.body.micrositeId
              );

              userCache.microsites[micrositeIndex].qrcodeUrl =
                microsite?.qrcodeUrl;
              userCache.microsites[micrositeIndex].qrCodeStyle = qrCode;
              await setDataInRedis(microsite.parentId.toString(), userCache);

              return res.status(200).send({
                redisCache: true,
                state: 'success',
                message: 'Qr code created',
                data: userCache,
              });
            }
            return res.status(200).send({
              redisCache: true,
              state: 'success',
              message: 'Qr code created',
              data: microsite,
            });
          }
        };

        return res.status(400).send({
          state: 'success',
          message: 'QR Code updated',
        });
      }
    }
  );
});

const getQrCode = catchAsync(async (req, res) => {
  const qrCode = await MicrositeQRCode.findOne({ microsite: req.params.id });
  if (qrCode) {
    return res.status(200).send({
      state: 'success',
      data: qrCode,
    });
  }
  return res.status(400).send({
    state: 'failed',
    message: 'Qr code not found',
  });
});

const customIconQr = catchAsync(async (req, res) => {
  const options = req.body.qrStyleData;
  const qrcode = await generateAndEncodeQrCode(options);

  return res.status(200).send({
    state: 'success',
    data: qrcode,
  });
});

const checkUsername = async (req, res) => {
  const url = await Url.findOne({ slug: req.body.slug });
  if (url) {
    return res.status(403).send({
      state: 'failed',
      message: 'Username already exist',
    });
  }
  return res.status(200).send({
    state: 'success',
    message: 'Username available',
  });
};

const updateUsername = catchAsync(async (req, res) => {
  // validate data before update username
  const { error } = usernameValidation(req.body);

  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error,
    });
  }
  const url = new Url({
    currentUrl: `https://swopme.app/sp/${req.body.slug}`,
    originalUrl: req.body.orgUrl,
    slug: req.body.slug,
  });
  const saveUrl = await url.save();
  const microsite = await Microsite.findById(req.body.micrositeId);
  if (microsite) {
    microsite.username = saveUrl.slug;
    await microsite?.save();
    return res.status(200).send({
      state: 'success',
      message: 'Username updated',
      data: saveUrl,
    });
  }
  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const activateQrCode = catchAsync(async (req, res) => {
  const qrcode = await QrcodeNFC.findOne({ qrcodeUrl: req.body.qrcodeUrl });
  if (qrcode?.micrositeId) {
    return res.status(400).send({
      state: 'failed',
      message: 'This QR already activated',
    });
  }

  if (qrcode) {
    qrcode.micrositeId = req.body.micrositeId;
    qrcode.micrositeUrl = req.body.micrositeUrl;
    await qrcode?.save();
    return res.status(200).send({
      state: 'success',
      message: 'Activate successfully',
    });
  }

  return res.status(400).send({
    state: 'failed',
    message: 'Qr code not found',
  });
});

const activateNFC = catchAsync(async (req, res) => {
  const microsite = await Microsite.findById(req.body.micrositeId);
  if (microsite) {
    microsite.nfcSerialNo = req.body.nfcSerialNo;
    await microsite?.save();
    return res.status(200).send({
      state: 'success',
      message: 'Activate successfully',
    });
  }
  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const createPkPass = catchAsync(async (req, res) => {
  const microsite = await Microsite.findById(req.params.id);
  // const thumbnail = microsite?.profilePic;
  if (microsite && microsite.parentId) {
    // await downloadImage(
    //   thumbnail ?? '',
    //   './passModels/custom.pass/thumbnail@2x.png'
    // );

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
        serialNumber: await makeid(10),
        foregroundColor: 'rgb(255, 255, 255)',
      })
    );

    pass.primaryFields.push({
      key: 'event',
      label: 'NAME',
      value: microsite?.name,
    });

    pass.secondaryFields.push({
      key: 'loc',
      label: 'Bio',
      value: microsite?.bio,
    });

    pass.backFields.push({
      key: 'website',
      label: 'Visit Swop Website',
      value: 'https://swopme.co',
    });

    pass.setBarcodes({
      message: microsite?.profileUrl,
      format: 'PKBarcodeFormatQR',
      messageEncoding: 'iso-8859-1',
    });

    const buffer = pass.getAsBuffer();
    const passFile = getPassOutputPath();
    await fs.promises.writeFile(passFile, buffer);

    // await fs.promises.unlink('./passModels/custom.pass/thumbnail@2x.png');
    const uploadFile = await cloudinary.uploader.upload(passFile, {
      resource_type: 'raw',
      folder: 'pass',
    });
    microsite.pkPassUrl = uploadFile.secure_url;
    await microsite?.save();

    const cachedResults = await getDataFromRedis(microsite.parentId.toString());

    if (cachedResults) {
      const userCache = JSON.parse(cachedResults);
      const micrositeIndex = userCache.microsites.findIndex(
        (el) => el._id === microsite._id.toString()
      );

      if (micrositeIndex !== -1) {
        userCache.microsites[micrositeIndex].pkPassUrl = uploadFile.secure_url;
        await setDataInRedis(microsite.parentId.toString(), userCache);
      }
    }

    return res.status(200).send({
      state: 'success',
      message: 'Pass created',
      data: uploadFile.secure_url,
    });
  }
  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found',
  });
});

const getMicrositeDataFromEns = async (ensName, privateKey) => {
  const cacheData = await getDataFromRedis(`chatListWithEns-${privateKey}`);
  const cacheArray = JSON.parse(cacheData || '[]') || [];
  const cachedMicrosite = cacheArray.find((el) => el.ens === ensName);
  if (cachedMicrosite) {
    return cachedMicrosite;
  }

  // const ensInfo = await EnsDomain.findOne({ domain: ensName });

  const microsite = await Microsite.findOne({ ens: ensName }).select(
    'name bio profilePic profileUrl ethAddress'
  );

  if (microsite && microsite.ethAddress) {
    const data = {
      _id: microsite._id,
      name: microsite.name,
      bio: microsite.bio,
      profilePic: microsite.profilePic,
      profileUrl: microsite.profileUrl,
      ens: ensName,
      ethAddress: microsite.ethAddress,
    };
    return data;
  }
};

const getDefaultMicrositeDataWithEns = async (id) => {
  const microsite = await Microsite.findById(id).select(
    'name bio profilePic profileUrl ens ethAddress ensData'
  );

  if (microsite && microsite.ens) {
    const data = {
      _id: microsite._id,
      name: microsite.name,
      bio: microsite.bio,
      profilePic: microsite.profilePic,
      profileUrl: microsite.profileUrl,
      ens: microsite.ens,
      ethAddress: microsite.ethAddress,
      ensData: microsite?.ensData,
    };
    return data;
  }
};

const getChatList = catchAsync(async (req, res) => {
  const { privateKey } = req.body;
  const ethPrivateKey = await decryptMessage(privateKey);
  const ensNames = await getBatchesEnsName(ethPrivateKey);

  if (ensNames.length > 0) {
    const microsites = await Promise.all(
      ensNames.map(async (ensName) => {
        const microsite = await getMicrositeDataFromEns(ensName, ethPrivateKey);
        return microsite;
      })
    );

    const defaultConnection = await DefaultConnection.find({}).select(
      'childId'
    );

    const defaultMicrosites = await Promise.all(
      defaultConnection.map(async (el) => {
        const microsite = await getDefaultMicrositeDataWithEns(el.childId);
        return microsite;
      })
    );

    microsites.push(...defaultMicrosites);

    const filterMicrosites = microsites.filter((el) => el);

    // Update the cache array and set data in Redis with a duration of 10 minutes
    await setDataInRedisWithDuration(
      `chatListWithEns-${ethPrivateKey}`,
      60 * 10,
      JSON.stringify(filterMicrosites)
    );

    return res.status(200).send({
      state: 'success',
      data: filterMicrosites,
    });
  }

  return res.status(200).send({
    state: 'success',
    data: [],
  });
});

const walletChatList = catchAsync(async (req, res) => {
  const { privateKey, senderWalletAddress } = req.body;
  const ethPrivateKey = await decryptMessage(privateKey);

  const getChat = await getConversationList(ethPrivateKey, senderWalletAddress);

  let microstesChat = [];

  if (getChat.length > 0) {
    const micrositePromises = getChat.map(async (item) => {
      const { peerAddress, lastMessageTime, unreadCount } = item;

      const ensData = await getEnsDataByAddress(peerAddress);
      if (ensData) {
        const ensOwner = await getMicrositeByEns(ensData.ens);
        if (ensOwner) {
          const data = {
            _id: ensOwner._id,
            name: ensOwner.name,
            bio: ensOwner.bio,
            profilePic: ensOwner.avatar,
            profileUrl: ensOwner.profileUrl,
            ens: ensData.ens,
            ethAddress: peerAddress,
            ensData: ensData?.ensData,
            lastMessageTime,
            unreadCount,
          };
          return data;
        }
      }
      return null;
    });

    microstesChat = await Promise.all(micrositePromises);
  }

  return res.status(200).send({
    state: 'success',
    data: microstesChat.filter(Boolean), // Filter out null values
  });
});

const isRedeemLinkValid = catchAsync(async (req, res) => {
  const { link, id } = req.body;
  const { claimed } = await isClaimed(link);
  if (claimed) {
    const redeemLink = await RedeemLink.findById(id);
    if (redeemLink) {
      const evmLink = redeemLink.evmLink;
      const updateLink = evmLink.map((el) => {
        console.log(link, el.link);
        if (el.link === link) {
          el.isClaimed = true;
        }
        return el;
      });
      redeemLink.evmLink = updateLink;
      await redeemLink.save();
    }
  }

  return res.status(200).send({
    state: 'success',
    data: claimed,
  });
});

const createMarketPlace = catchAsync(async (req, res) => {
  console.log('Incoming Request Body:', req.body);

  // Step 1: Input Validation
  const { error } = createMarketPlaceValidation(req.body);
  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.details.map((e) => e.message).join(', '),
    });
  }

  // Step 2: Destructure Input
  const {
    micrositeId,
    collectionId,
    templateId,
    itemName,
    itemImageUrl,
    itemDescription,
    itemPrice,
    itemCategory,
  } = req.body;

  // Step 3: Create Marketplace Object
  const marketPlaceObj = {
    micrositeId,
    collectionId,
    templateId,
    itemName,
    itemImageUrl,
    itemDescription,
    itemPrice,
    itemCategory,
    active: false, // Default inactive until toggled
  };

  // Step 4: Call Service Layer to Handle DB and Cache
  const result = await createMarketPlaceEntry(
    'marketPlace',
    micrositeId,
    marketPlaceObj
  );

  // Step 5: Send Appropriate Response
  if (result) {
    return res.status(200).send({
      redisCache: result.redisCache,
      state: 'success',
      message: 'Marketplace entry created successfully.',
      data: result.data,
    });
  }

  // Failure Response
  return res.status(400).send({
    state: 'failed',
    message: 'Microsite not found or marketplace entry creation failed.',
  });
});

const createMarketPlaceLocal = catchAsync(async (req, res) => {
  console.log("Incoming Request Body:", req.body);

  // Step 1: Input Validation
  const { error } = createMarketPlaceLocalValidation(req.body);
  if (error) {
    return res.status(400).send({
      state: "failed",
      message: error.details.map((e) => e.message).join(", "),
    });
  }

  // Step 2: Destructure Input (remove collectionId)
  const {
    micrositeId,
    // collectionId is removed in the local architecture
    templateId,
    itemName,
    itemImageUrl,
    itemDescription,
    itemPrice,
    itemCategory,
  } = req.body;

  // Step 3: Create Marketplace Object (without collectionId)
  const marketPlaceObj = {
    micrositeId,
    templateId,
    itemName,
    itemImageUrl,
    itemDescription,
    itemPrice,
    itemCategory,
    active: false, // Default inactive until toggled
  };

  // Step 4: Call Service Layer using createMarketPlaceEntryLocal
  const result = await createMarketPlaceEntryLocal(
    "marketPlaceLocal",
    micrositeId,
    marketPlaceObj
  );

  // Step 5: Send Appropriate Response
  if (result) {
    return res.status(200).send({
      redisCache: result.redisCache,
      state: "success",
      message: "Marketplace entry created successfully.",
      data: result.data,
    });
  }

  return res.status(400).send({
    state: "failed",
    message: "Microsite not found or marketplace entry creation failed.",
  });
});

module.exports = {
  createMicrosite,
  createQrCode,
  updateMicrosite,
  deleteMicrosite,
  createSocialSmall,
  updateSocialSmall,
  deleteSocialSmall,
  createSocialLarge,
  updateSocialLarge,
  deleteSocialLarge,
  createInfoBar,
  updateInfoBar,
  deleteInfoBar,
  createContact,
  updateContact,
  deleteContact,
  createProduct,
  updateProduct,
  deleteProduct,
  createEmbed,
  createSubscriber,
  updateEmbed,
  deleteEmbed,
  tapCounter,
  bypassOnOff,
  addPKPass,
  updateUsername,
  checkUsername,
  activateQrCode,
  customIconQr,
  activateNFC,
  createPkPass,
  addParentMicrositeSocial,
  createParentMicrosite,
  createBlog,
  updateBlog,
  deleteBlog,
  createEnsDomain,
  updateEnsDomain,
  deleteEnsDomain,
  createAudio,
  updateAudio,
  deleteAudio,
  createVideo,
  updateVideo,
  deleteVideo,
  createRedeemLink,
  updateRedeemLink,
  deleteRedeemLink,
  createReferral,
  updateReferral,
  deleteReferral,
  getChatList,
  walletChatList,
  getQrCode,
  isRedeemLinkValid,
  createMarketPlace,
  createMarketPlaceLocal
};
