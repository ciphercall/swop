const {
  QRCodeStyling,
} = require('qr-code-styling-node/lib/qr-code-styling.common');

const nodeCanvas = require('canvas');
const { nanoid } = require('nanoid');
const cloudinary = require('cloudinary').v2;
const { PKPass } = require('passkit-generator');
const fs = require('file-system');
const path = require('path');
const Jimp = require('jimp');
const downloadImage = require('../../utils/downloadImage');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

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
const {
  micrositeValidation,
  socialValidation,
  infoBarValidation,
  contactValidation,
  productValidation,
  videoValidation,
  subscriberValidation,
  micrositeUpdateValidation,
  updateProductValidation,
  updateContactValidation,
  updateInfoBarValidation,
  updateSocialValidation,
  updateVideoValidation,
  bypassValidation,
  usernameValidation,
} = require('../../utils/schemaValidation');

const customQrData = require('../../utils/customQrData');
const catchAsync = require('../../utils/catchAsync');
const AppError = require('../../utils/appError');
const { getDataFromRedis, setDataInRedis } = require('../../utils/redis');
const { makeid } = require('../../utils/string');
const { profileUrl } = require('../../helper/microsite');
const {
  getPassOptions,
  getPassOverrides,
  getPassOutputPath,
  PASS_NOT_CONFIGURED_MESSAGE,
} = require('../../utils/passConfig');
/* eslint-disable */

const generateQrCode = async (url) => {
  customQrData.data = url;

  const qrCodeImage = new QRCodeStyling({
    nodeCanvas,
    ...customQrData,
  });

  try {
    const qrBuffer = await qrCodeImage.getRawData('png');

    const qrImage = await Jimp.read(qrBuffer);
    const overlayImage = await Jimp.read('powerby.png');

    qrImage.composite(overlayImage.resize(450, 450), 0, 0);

    await new Promise((resolve, reject) => {
      qrImage.write(`new_qr.png`, () => {
        resolve();
      });
    });
  } catch (err) {
    console.error(err);
    throw err;
  }
};

const createMicrosite = catchAsync(async (req, res) => {
  // validate data before create a microsite
  const { error } = micrositeValidation(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  // Social Object info
  const socialinfo = {
    socialTop: [],
    videoUrl: [],
    socialLarge: [],
    product: [],
    infoBar: [],
    contact: [],
  };

  const {
    name,
    bio,
    profilePic,
    brandImg,
    backgroundImg,
    gatedAccess,
    gatedInfo,
    parentId,
  } = req.body;

  const UserProfileUrl = await profileUrl(name);

  await generateQrCode(UserProfileUrl.currentUrl);

  const imageAsBase64 = `data:image/png;base64,${fs.readFileSync(
    'new_qr.png',
    'base64'
  )}`;

  if (fs.existsSync(`new_qr.png`)) {
    fs.unlink(`new_qr.png`, (err) => {
      if (err) {
        console.log(err);
      }
    });
  }

  // // Upload the image to Cloudinary
  // // let imgUrl;
  // // try {
  // //   imgUrl = await cloudinary.uploader.upload(imageAsBase64);
  // // } catch (err) {
  // //   console.log(err);
  // // }

  const micrositeData = {
    parentId: req.body.parentId,
    name,
    bio,
    username: UserProfileUrl.slug,
    profilePic,
    backgroundImg,
    brandImg,
    profileUrl: UserProfileUrl?.currentUrl,
    qrcodeUrl: imageAsBase64,
    gatedAccess,
    gatedInfo,
    pkPassUrl: null,
    direct: null,
    totalTap: 0,
    info: socialinfo,
  };

  const microsite = new Microsite(micrositeData);
  const saveMicrosite = await microsite.save();

  const parentUser = await User.findById(parentId);

  if (parentUser) {
    parentUser.microsites.push(saveMicrosite._id);
    await parentUser.save();
  }

  const cachedResults = await getDataFromRedis(parentUser._id);
  const updateCache = cachedResults ? JSON.parse(cachedResults) : null;

  if (updateCache) {
    updateCache.microsites.push(saveMicrosite);
    await setDataInRedis(parentUser._id, updateCache);
  }

  return res.status(200).send({
    redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully create microsite',
    data: updateCache || saveMicrosite,
  });
});

const updateMicrosite = catchAsync(async (req, res, next) => {
  // validate data before create a microsite
  const { error } = micrositeUpdateValidation(req.body);
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const {
    _id,
    name,
    bio,
    brandImg,
    username,
    profilePic,
    backgroundImg,
    gatedAccess,
    gatedInfo,
  } = req.body;

  const microsite = await Microsite.findById(_id);

  if (!microsite) {
    return next(new AppError(`Microsite Id: ${_id} not found`, 404));
  }

  microsite.name = name;
  microsite.bio = bio;
  microsite.brandImg = brandImg;
  microsite.username = username;
  microsite.profilePic = profilePic;
  microsite.backgroundImg = backgroundImg;
  microsite.gatedAccess = gatedAccess;
  microsite.gatedInfo = gatedInfo;

  try {
    await microsite.save();
  } catch (err) {
    return next(new AppError(`Error updating microsite: ${err.message}`, 500));
  }

  const cachedResults = await getDataFromRedis(microsite.parentId);
  const userCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const index = userCache.microsites.findIndex((el) => el._id === _id);
    const updatedMicrosite = {
      ...userCache.microsites[index],
      name,
      bio,
      brandImg,
      username,
      profilePic,
      backgroundImg,
      gatedAccess,
      gatedInfo,
    };
    userCache.microsites[index] = updatedMicrosite;

    try {
      await setDataInRedis(microsite.parentId, userCache);
    } catch (err) {
      return next(new AppError(`Error updating cache: ${err.message}`, 500));
    }

    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: microsite,
  });
});

const deleteMicrosite = catchAsync(async (req, res, next) => {
  const microsite = await Microsite.findById(req.body._id);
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

    const { socialTop, socialLarge, infoBar, product, contact } =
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
      const cachedResults = await getDataFromRedis(microsite.parentId);
      const microCache = JSON.parse(cachedResults);

      const filterUserCache = microCache.microsites.filter(
        (item) => item._id.toString() !== req.body._id.toString()
      );

      microCache.microsites = filterUserCache;
      await setDataInRedis(microsite.parentId, microCache);

      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'Microsite deleted',
        data: microCache,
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
  const socialSmall = new SocialSmall(socialObj);
  const savedSocialSmall = await socialSmall.save();

  const microsite = await Microsite.findById(micrositeId);
  microsite.info.socialTop.push(savedSocialSmall._id);
  await microsite.save();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const updateCache = cachedResults ? JSON.parse(cachedResults) : null;

  if (updateCache) {
    const micrositeIndex = updateCache.microsites.findIndex(
      (el) => el._id === microsite?._id.toString()
    );

    if (micrositeIndex >= 0) {
      updateCache.microsites[micrositeIndex].info.socialTop.push(
        savedSocialSmall
      );
      await setDataInRedis(microsite?.parentId, updateCache);
      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'Successfully create Social small',
        data: updateCache,
      });
    }
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Successfully create Social small',
    data: savedSocialSmall,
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

  SocialSmall.findOneAndUpdate(
    { _id: req.body._id },
    {
      $set: {
        name: req.body.name,
        value: req.body.value,
        url: req.body.url,
        iconName: req.body.iconName,
        iconPath: req.body.iconPath,
        group: req.body.group,
      },
    },
    { new: true },
    async (err, social) => {
      if (err)
        return res.status(400).send({
          state: 'failed',
          message: err,
        });

      const microsite = await Microsite.findById(req.body.micrositeId);
      const parentId = microsite?.parentId;
      // Check if the data is in the cache
      const cachedResults = await getDataFromRedis(parentId);

      if (cachedResults) {
        // Update the cache with the new data
        const userCache = JSON.parse(cachedResults);
        const micrositeIndex = userCache.microsites.findIndex(
          (el) => el._id === req.body.micrositeId
        );
        // Check if the microsite exists in the cache
        if (micrositeIndex >= 0) {
          const socialIndex = userCache.microsites[
            micrositeIndex
          ].info.socialTop.findIndex((el) => el._id === social._id.toString());
          // Check if the social info exists in the cache
          if (socialIndex >= 0) {
            userCache.microsites[micrositeIndex].info.socialTop[socialIndex] =
              social;

            await setDataInRedis(parentId, userCache);
            return res.status(200).send({
              redisCache: true,
              state: 'success',
              message: 'Info updated',
              data: userCache,
            });
          }
        }
      }

      // If the data is not in the cache, return the updated social info
      return res.status(200).send({
        redisCache: false,
        state: 'success',
        message: 'Info updated',
        data: social,
      });
    }
  );
});

const deleteSocialSmall = catchAsync(async (req, res) => {
  const socialSmall = await SocialSmall.findById(req.body._id);
  const microsite = await Microsite.findById(req.body.micrositeId);
  const parentId = microsite?.parentId;

  // Filter the socialTop array to remove the item with the specified _id
  const filterProduct = await microsite?.info?.socialTop.filter(
    (item) => item.toString() !== socialSmall._id.toString()
  );

  if (socialSmall?.active) {
    microsite.direct = null;
  }

  // Update the microsite with the new socialTop array
  microsite.info = { ...microsite?.info, socialTop: filterProduct };
  await microsite?.save();
  await socialSmall?.delete();

  // Check if the data is in the cache
  const cachedResults = await getDataFromRedis(parentId);
  if (cachedResults) {
    // Update the cache with the new data
    const userCache = JSON.parse(cachedResults);
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body.micrositeId
    );
    const { socialTop } = userCache.microsites[micrositeIndex].info;
    const filtersocialTop = socialTop.filter((el) => el._id !== req.body._id);
    userCache.microsites[micrositeIndex].info.socialTop = filtersocialTop;
    if (
      userCache.microsites[micrositeIndex].direct?.socialId === req.body._id
    ) {
      userCache.microsites[micrositeIndex].direct = null;
    }
    await setDataInRedis(parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: `Delete social of microsite: ${microsite._id}`,
      data: userCache,
    });
  }

  // If the data is not in the cache, return the updated microsite info
  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: `Delete social of microsite: ${microsite._id}`,
    data: microsite,
  });
});

const createSocialLarge = catchAsync(async (req, res) => {
  //validate data before creating small social icon
  const { error } = socialValidation(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  const socialLarge = new SocialLarge({
    micrositeId: req.body.micrositeId,
    name: req.body.name,
    value: req.body.value,
    url: req.body.url,
    iconName: req.body.iconName,
    iconPath: req.body.iconPath,
    group: req.body.group,
    active: false,
  });

  const savedSocialLarge = await socialLarge.save();
  const microsite = await Microsite.findById(req.body.micrositeId);
  const parentId = microsite?.parentId;

  // Add the new socialLarge item to the microsite's socialLarge array
  microsite?.info?.socialLarge.push(savedSocialLarge._id);
  await microsite?.save();

  // Check if the data is in the cache
  const cachedResults = await getDataFromRedis(parentId);
  if (cachedResults) {
    // Update the cache with the new data
    const updateCache = JSON.parse(cachedResults);
    const micrositeIndex = updateCache.microsites.findIndex(
      (el) => el._id === microsite?._id.toString()
    );

    updateCache.microsites[micrositeIndex].info.socialLarge.push(
      savedSocialLarge
    );

    await setDataInRedis(parentId, updateCache);

    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Successfully create Social large',
      data: updateCache,
    });
  }

  // If the data is not in the cache, return the saved socialLarge item
  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Successfully create Social large',
    data: savedSocialLarge,
  });
});

const updateSocialLarge = catchAsync(async (req, res) => {
  const { error } = updateSocialValidation(req.body); //validate data before updating large social icon
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error.details[0].message,
    });

  const social = await SocialLarge.findOneAndUpdate(
    { _id: req.body._id },
    {
      $set: {
        name: req.body.name,
        value: req.body.value,
        url: req.body.url,
        iconName: req.body.iconName,
        iconPath: req.body.iconPath,
        group: req.body.group,
      },
    },
    { new: true }
  );

  if (!social) {
    return res.status(400).send({
      state: 'failed',
      message: 'SocialLarge not found',
    });
  }

  const microsite = await Microsite.findById(social.micrositeId);

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = cachedResults ? JSON.parse(cachedResults) : null;

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body.micrositeId
    );

    const socialIndex = userCache.microsites[
      micrositeIndex
    ].info.socialLarge.findIndex((el) => el._id === social._id.toString());

    userCache.microsites[micrositeIndex].info.socialLarge[socialIndex] = social;

    await setDataInRedis(microsite?.parentId, userCache);

    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: social,
  });
});

const deleteSocialLarge = catchAsync(async (req, res) => {
  const largeSocial = await SocialLarge.findById(req.body._id);
  if (!largeSocial) {
    return res.status(400).send({
      state: 'failed',
      message: 'SocialLarge not found',
    });
  }

  const microsite = await Microsite.findById(largeSocial.micrositeId);
  if (!microsite) {
    return res.status(400).send({
      state: 'failed',
      message: 'Microsite not found',
    });
  }

  const filterProduct = microsite.info.socialLarge.filter(
    (item) => item.toString() !== largeSocial._id.toString()
  );

  if (largeSocial?.active) {
    microsite.direct = null;
  }

  microsite.info = { ...microsite.info, socialLarge: filterProduct };
  await microsite.save();
  await largeSocial.delete();

  const cachedResults = await getDataFromRedis(microsite.parentId);
  const userCache = cachedResults ? JSON.parse(cachedResults) : {};

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body.micrositeId
    );
    const { socialLarge } = userCache.microsites[micrositeIndex].info;
    const filtersocialTop = socialLarge.filter((el) => el._id !== req.body._id);
    userCache.microsites[micrositeIndex].info.socialLarge = filtersocialTop;
    if (
      userCache.microsites[micrositeIndex].direct?.socialId === req.body._id
    ) {
      userCache.microsites[micrositeIndex].direct = null;
    }
    await setDataInRedis(microsite.parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: microsite,
  });
});

const createInfoBar = catchAsync(async (req, res) => {
  const { error } = infoBarValidation(req.body); //validate data before creating infobar
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });

  const infoBar = new InfoBar({
    micrositeId: req.body.micrositeId,
    active: false,
    title: req.body.title,
    link: req.body.link,
    description: req.body.description,
    iconName: req.body.iconName,
    iconPath: req.body.iconPath,
  });

  const saveInfoBar = await infoBar.save();
  const microsite = await Microsite.findById(req.body.micrositeId);
  if (!microsite) {
    return res.status(400).send({
      state: 'failed',
      message: 'Microsite not found',
    });
  }

  microsite.info.infoBar.push(saveInfoBar._id);
  await microsite.save();

  const cachedResults = await getDataFromRedis(microsite.parentId);

  if (cachedResults) {
    const updateCache = JSON.parse(cachedResults);
    const micrositeIndex = updateCache.microsites.findIndex(
      (el) => el._id === microsite._id.toString()
    );

    updateCache.microsites[micrositeIndex].info.infoBar.push(saveInfoBar);

    await setDataInRedis(microsite.parentId, updateCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Successfully create Infobar',
      data: updateCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Successfully create Infobar',
    data: saveInfoBar,
  });
});

const updateInfoBar = catchAsync(async (req, res) => {
  const { error } = updateInfoBarValidation(req.body); //validate data before updating info bar
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const { _id, micrositeId, title, link, description, iconName, iconPath } =
    req.body;

  const infoBar = await InfoBar.findOneAndUpdate(
    { _id },
    {
      $set: {
        title,
        link,
        description,
        iconName,
        iconPath,
      },
    },
    { new: true }
  );

  if (!infoBar) {
    return res.status(400).send({
      state: 'failed',
      message: 'InfoBar not found',
    });
  }

  const microsite = await Microsite.findById(infoBar.micrositeId);
  if (!microsite) {
    return res.status(400).send({
      state: 'failed',
      message: 'Microsite not found',
    });
  }

  const cachedResults = await getDataFromRedis(microsite?.parentId);

  if (cachedResults) {
    const userCache = JSON.parse(cachedResults);
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === micrositeId
    );

    const socialIndex = userCache.microsites[
      micrositeIndex
    ].info.infoBar.findIndex((el) => el._id === infoBar._id.toString());

    userCache.microsites[micrositeIndex].info.infoBar[socialIndex] = infoBar;

    await setDataInRedis(microsite?.parentId, userCache);

    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: infoBar,
  });
});

const deleteInfoBar = catchAsync(async (req, res) => {
  const info = await InfoBar.findById(req.body._id);
  const microsite = await Microsite.findById(info?.micrositeId);

  const filterProduct = await microsite?.info?.infoBar.filter(
    (item) => item.toString() !== info._id.toString()
  );

  if (info?.active) {
    microsite.direct = null;
  }

  microsite.info = { ...microsite?.info, infoBar: filterProduct };
  await microsite?.save();
  await info?.delete();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body.micrositeId
    );
    const { infoBar } = userCache.microsites[micrositeIndex].info;
    const filtersocialTop = infoBar.filter((el) => el._id !== req.body._id);
    userCache.microsites[micrositeIndex].info.infoBar = filtersocialTop;
    if (
      userCache.microsites[micrositeIndex].direct?.socialId === req.body._id
    ) {
      userCache.microsites[micrositeIndex].direct = null;
    }
    await setDataInRedis(microsite?.parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: microsite,
  });
});

const createContact = catchAsync(async (req, res) => {
  const { error } = contactValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const { micrositeId, name, mobileNo, email, address, websiteUrl } = req.body;

  const microsite = await Microsite.findById(micrositeId);

  if (!microsite)
    return res
      .status(404)
      .send({ state: 'failed', message: 'Microsite not found' });

  const contact = new Contact({
    micrositeId,
    active: false,
    name,
    mobileNo,
    email,
    address,
    websiteUrl,
  });

  microsite.info.contact.push(contact._id);

  const [saveContact, updatedMicrosite] = await Promise.all([
    contact.save(),
    microsite.save(),
  ]);

  const cachedResults = await getDataFromRedis(microsite.parentId);

  if (!cachedResults)
    return res.status(200).send({
      redisCache: false,
      state: 'success',
      message: 'Successfully created Contact',
      data: saveContact,
    });

  const updateCache = JSON.parse(cachedResults);
  const micrositeIndex = updateCache.microsites.findIndex(
    (el) => el._id === microsite._id.toString()
  );
  if (micrositeIndex < 0)
    return res
      .status(404)
      .send({ state: 'failed', message: 'Microsite not found in cache' });

  updateCache.microsites[micrositeIndex].info.contact.push(contact);
  await setDataInRedis(microsite.parentId, updateCache);

  return res.status(200).send({
    redisCache: true,
    state: 'success',
    message: 'Successfully created Contact',
    data: updateCache,
  });
});

const updateContact = catchAsync(async (req, res) => {
  const { _id, name, mobileNo, email, address, websiteUrl, micrositeId } =
    req.body;

  const { error } = updateContactValidation(req.body); // validate data before updating contact
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const contact = await Contact.findOneAndUpdate(
    { _id },
    { $set: { name, mobileNo, email, address, websiteUrl } },
    { new: true }
  );

  if (!contact) {
    return res.status(404).send({
      state: 'failed',
      message: 'Contact not found',
    });
  }

  const microsite = await Microsite.findById(micrositeId);

  if (!microsite) {
    return res.status(404).send({
      state: 'failed',
      message: 'Microsite not found',
    });
  }

  // check if contact is in cache
  const cachedResults = await getDataFromRedis(microsite.parentId);

  if (!cachedResults) {
    return res.status(200).send({
      redisCache: false,
      state: 'success',
      message: 'Info updated',
      data: contact,
    });
  }
  // if contact is in cache
  const userCache = JSON.parse(cachedResults);

  const micrositeIndex = userCache.microsites.findIndex(
    (el) => el._id === micrositeId
  );

  if (micrositeIndex < 0) {
    return res.status(404).send({
      state: 'failed',
      message: 'Microsite not found in cache',
    });
  }

  const socialIndex = userCache.microsites[
    micrositeIndex
  ].info.contact.findIndex((el) => el._id === contact._id.toString());

  if (socialIndex < 0) {
    return res.status(404).send({
      state: 'failed',
      message: 'Contact not found in cache',
    });
  }

  userCache.microsites[micrositeIndex].info.contact[socialIndex] = contact;

  await setDataInRedis(micrositeId, userCache);

  return res.status(200).send({
    redisCache: true,
    state: 'success',
    message: 'Info updated',
    data: userCache,
  });
});

const deleteContact = catchAsync(async (req, res) => {
  const contact = await Contact.findById(req.body._id);
  const microsite = await Microsite.findById(contact?.micrositeId);

  if (!contact || !microsite) {
    return res.status(404).send({
      state: 'failed',
      message: 'Contact or Microsite not found',
    });
  }
  if (contact?.active) {
    microsite.direct = null;
  }
  await contact.delete();
  microsite.info.contact = microsite.info.contact.filter(
    (id) => id.toString() !== req.body._id.toString()
  );
  await microsite.save();

  const cachedResults = await getDataFromRedis(microsite.parentId);

  if (cachedResults) {
    const userCache = JSON.parse(cachedResults);
    const micrositeIndex = userCache.microsites.findIndex(
      (ms) => ms._id === req.body.micrositeId
    );
    if (micrositeIndex >= 0) {
      userCache.microsites[micrositeIndex].info.contact = userCache.microsites[
        micrositeIndex
      ].info.contact.filter((c) => c._id !== req.body._id);
      if (
        userCache.microsites[micrositeIndex].direct?.socialId === req.body._id
      ) {
        userCache.microsites[micrositeIndex].direct = null;
      }
      await setDataInRedis(microsite.parentId, userCache);
    }
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Contact deleted',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Contact deleted',
    data: microsite,
  });
});

const createProduct = catchAsync(async (req, res) => {
  const { error } = productValidation(req.body); //validate data before creating product
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });

  const { micrositeId, title, price, description, imageUrl, paymentUrl } =
    req.body;

  const microsite = await Microsite.findById(micrositeId);
  const cachedResults = await getDataFromRedis(microsite?.parentId);

  const product = new Product({
    micrositeId,
    active: false,
    title,
    price,
    description,
    imageUrl,
    paymentUrl,
  });

  const savedProduct = await product.save();
  microsite?.info?.product.push(savedProduct._id);
  await microsite?.save();

  if (cachedResults) {
    const updateCache = JSON.parse(cachedResults);
    const micrositeIndex = updateCache.microsites.findIndex(
      (el) => el._id === microsite?._id.toString()
    );

    updateCache.microsites[micrositeIndex]?.info?.product.push(savedProduct);

    await setDataInRedis(microsite?.parentId, updateCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Successfully create Product',
      data: updateCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Successfully create Product',
    data: saveProduct,
  });
});

const updateProduct = catchAsync(async (req, res) => {
  const { error } = updateProductValidation(req.body); // validate data before updating a product
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const { _id, micrositeId, title, price, description, imageUrl, paymentUrl } =
    req.body;
  const product = await Product.findOneAndUpdate(
    { _id },
    {
      $set: {
        title,
        price,
        imageUrl,
        description,
        paymentUrl,
      },
    },
    { new: true }
  );

  if (!product) {
    return res.status(400).send({
      state: 'failed',
      message: 'Product not found',
    });
  }

  const microsite = await Microsite.findById(product.micrositeId);
  const cachedResults = await getDataFromRedis(microsite?.parentId);

  if (cachedResults) {
    const userCache = JSON.parse(cachedResults);
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === micrositeId
    );

    const socialIndex = userCache.microsites[
      micrositeIndex
    ].info.product.findIndex((el) => el._id === _id.toString());

    userCache.microsites[micrositeIndex].info.product[socialIndex] = product;

    await setDataInRedis(microsite?.parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: product,
  });
});

const deleteProduct = catchAsync(async (req, res) => {
  const productSocial = await Product.findById(req.body._id);
  const microsite = await Microsite.findById(productSocial?.micrositeId);
  if (productSocial?.active) {
    microsite.direct = null;
  }
  const filterProduct = await microsite?.info?.product.filter(
    (item) => item.toString() !== productSocial._id.toString()
  );

  microsite.info = { ...microsite?.info, product: filterProduct };

  await microsite?.save();
  await productSocial?.delete();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body.micrositeId
    );
    const { product } = userCache.microsites[micrositeIndex].info;
    const filtersocial = product.filter((el) => el._id !== req.body._id);
    userCache.microsites[micrositeIndex].info.product = filtersocial;
    if (
      userCache.microsites[micrositeIndex].direct?.socialId === req.body._id
    ) {
      userCache.microsites[micrositeIndex].direct = null;
    }
    await setDataInRedis(microsite?.parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: microsite,
  });
});

const createEmbedVideo = catchAsync(async (req, res) => {
  const { error } = videoValidation(req.body); //validate data before creating embedVideo
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });
  const video = new EmbedVideo({
    micrositeId: req.body.micrositeId,
    videoUrl: req.body.videoUrl,
  });

  const saveVideo = await video.save();
  const microsite = await Microsite.findById(req.body.micrositeId);
  microsite.info.videoUrl = [saveVideo._id];
  await microsite?.save();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const updateCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const micrositeIndex = updateCache.microsites.findIndex(
      (el) => el._id === microsite?._id.toString()
    );

    updateCache.microsites[micrositeIndex].info.videoUrl = [saveVideo];

    await setDataInRedis(microsite?.parentId, updateCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Successfully create video',
      data: updateCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Successfully create video',
    data: saveVideo,
  });
});

const updateEmbedVideo = catchAsync(async (req, res) => {
  // validate data before updating a product
  const { error } = updateVideoValidation(req.body);
  if (error)
    return res.status(400).send({
      state: 'validation failed',
      message: error,
    });

  const { _id, micrositeId, videoUrl } = req.body;

  const video = await EmbedVideo.findOneAndUpdate(
    { _id },
    { $set: { videoUrl } },
    { new: true }
  );

  if (!video) {
    return res.status(400).send({
      state: 'failed',
      message: 'Video not found',
    });
  }

  const microsite = await Microsite.findById(micrositeId);
  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = JSON.parse(cachedResults);
  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === micrositeId
    );

    const socialIndex = userCache.microsites[
      micrositeIndex
    ].info.videoUrl.findIndex((el) => el._id === video._id.toString());

    userCache.microsites[micrositeIndex].info.videoUrl[socialIndex] = video;

    await setDataInRedis(microsite?.parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Info updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: video,
  });
});

const deleteEmbedVideo = catchAsync(async (req, res) => {
  const videoSocial = await EmbedVideo.findById(req.body._id);
  const microsite = await Microsite.findById(videoSocial?.micrositeId);
  if (videoSocial?.active) {
    microsite.direct = null;
  }
  microsite.info = { ...microsite?.info, videoUrl: [] };
  await microsite?.save();
  await videoSocial?.delete();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body.micrositeId
    );

    // Check if the microsite exists in the cache
    if (micrositeIndex >= 0) {
      userCache.microsites[micrositeIndex].info.videoUrl = [];
      if (
        userCache.microsites[micrositeIndex].direct?.socialId === req.body._id
      ) {
        userCache.microsites[micrositeIndex].direct = null;
      }
      await setDataInRedis(microsite?.parentId, userCache);
      return res.status(200).send({
        redisCache: true,
        state: 'success',
        message: 'Info updated',
        data: userCache,
      });
    }
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Info updated',
    data: microsite,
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
  updateUser?.subscriber.push(saveSubscriber._id);
  await updateUser?.save();

  const cachedResults = await getDataFromRedis(updateUser._id);
  const userCache = JSON.parse(cachedResults);
  if (cachedResults) {
    userCache.subscriber.push(saveSubscriber);

    await setDataInRedis(updateUser._id, userCache);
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
});

const tapCounter = catchAsync(async (req, res, next) => {
  const { parentId, micrositeId, isSocial, socialTypes, socialId } = req.body;
  const timestamp = Date.now();
  const date = new Date().toISOString();

  const user = await User.findById(parentId);
  user?.tap.push({
    micrositeId,
    isSocial,
    socialTypes,
    socialId,
    timestamp,
    date,
  });

  await user?.save();

  const microsite = await Microsite.findById(micrositeId);

  if (!microsite) {
    return next(new AppError(`Microsite Id: ${micrositeId} not found`, 404));
  }

  microsite.totalTap += 1;
  await microsite?.save();

  const socialTypesToModel = {
    socialTop: SocialSmall,
    socialLarge: SocialLarge,
    infoBar: InfoBar,
    contact: Contact,
    product: Product,
    videoUrl: EmbedVideo,
    video: EmbedVideo,
  };

  if (isSocial) {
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

  // Map the different socialTypes to their corresponding models
  const socialTypesToModel = {
    socialTop: SocialSmall,
    socialLarge: SocialLarge,
    infoBar: InfoBar,
    contact: Contact,
    product: Product,
    videoUrl: EmbedVideo,
    video: EmbedVideo,
  };

  // If microsite exist and direct is true, turn off bypass
  if (microsite.direct) {
    const Model = socialTypesToModel[microsite.direct.socialTypes];
    const social = await Model.findById(microsite.direct.socialId);
    social.active = false;
    await social?.save();

    microsite.direct = null;
    await microsite.save();
  }

  // If active status is true
  if (status) {
    // update microsite direct info
    microsite.direct = {
      socialTypes,
      socialId,
    };
    await microsite.save();
    // set social active status true
    const Model = socialTypesToModel[socialTypes];
    const social = await Model.findById(socialId);
    social.active = true;
    await social?.save();
  }

  const cachedResults = await getDataFromRedis(microsite.parentId);
  const userCache = JSON.parse(cachedResults);
  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === micrositeId
    );

    const info = await Microsite.findById(micrositeId)
      .select(
        'parentId name bio brandImg username profilePic backgroundImg gatedAccess gatedInfo pkPassUrl totalTap direct profileUrl qrcodeUrl info'
      )
      .populate('info.socialTop')
      .populate('info.videoUrl')
      .populate('info.socialLarge')
      .populate('info.product')
      .populate('info.infoBar')
      .populate('info.contact');

    userCache.microsites[micrositeIndex] = info;
    await setDataInRedis(microsite.parentId, userCache);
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
});

const addPKPass = catchAsync(async (req, res) => {
  const microsite = await Microsite.findById(req.body._id);
  microsite.pkPassUrl = req.body.passurl;
  await microsite.save();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === req.body._id
    );

    userCache.microsites[micrositeIndex].pkPassUrl = req.body.passurl;
    await setDataInRedis(microsite?.parentId, userCache);
    return res.status(200).send({
      redisCache: true,
      state: 'success',
      message: 'Pkpass updated',
      data: userCache,
    });
  }

  return res.status(200).send({
    redisCache: false,
    state: 'success',
    message: 'Pkpass updated',
    data: microsite,
  });
});

const createQrCode = catchAsync(async (req, res) => {
  const options = req.body.qrStyleData;
  const qrCodeImage = new QRCodeStyling({
    nodeCanvas,
    ...options,
  });

  await qrCodeImage.getRawData('png').then((buffer) => {
    fs.writeFileSync('qrcode.png', buffer);
  });

  const imageAsBase64 = `data:image/png;base64,${fs.readFileSync(
    'qrcode.png',
    'base64'
  )}`;

  if (fs.existsSync(`${__dirname}/qrcode.png`)) {
    fs.unlink(`${__dirname}/qrcode.png`, (err) => {
      if (err) {
        console.log(err);
      }
    });
  }
  Microsite.findOneAndUpdate(
    { _id: req.body.micrositeId },
    { $set: { qrcodeUrl: imageAsBase64 } },
    { new: true },
    async (err, microsite) => {
      if (err) {
        return res.status(400).send({
          state: 'failed',
          message: err,
        });
      }

      const cachedResults = await getDataFromRedis(microsite?.parentId);

      if (cachedResults) {
        const userCache = JSON.parse(cachedResults);
        const micrositeIndex = userCache.microsites.findIndex(
          (el) => el._id === req.body.micrositeId
        );

        userCache.microsites[micrositeIndex].qrcodeUrl = microsite?.qrcodeUrl;
        await setDataInRedis(microsite?.parentId, userCache);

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
  );
});

const customIconQr = catchAsync(async (req, res) => {
  const options = req.body.qrStyleData;
  const qrCodeImage = new QRCodeStyling({
    nodeCanvas,
    ...options,
  });

  await qrCodeImage.getRawData('png').then((buffer) => {
    fs.writeFileSync('qrcode.png', buffer);
  });

  const imageAsBase64 = `data:image/png;base64,${fs.readFileSync(
    'qrcode.png',
    'base64'
  )}`;

  return res.status(200).send({
    state: 'success',
    data: imageAsBase64,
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
  microsite.username = saveUrl.slug;
  await microsite?.save();
  return res.status(200).send({
    state: 'success',
    message: 'Username updated',
    data: saveUrl,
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

  qrcode.micrositeId = req.body.micrositeId;
  qrcode.micrositeUrl = req.body.micrositeUrl;
  await qrcode?.save();
  return res.status(200).send({
    state: 'success',
    message: 'Activate successfully',
  });
});

const activateNFC = catchAsync(async (req, res) => {
  const microsite = await Microsite.findById(req.body.micrositeId);
  microsite.nfcSerialNo = req.body.nfcSerialNo;
  await microsite?.save();
  return res.status(200).send({
    state: 'success',
    message: 'Activate successfully',
  });
});

const createPkPass = catchAsync(async (req, res) => {
  const microsite = await Microsite.findById(req.params.id);
  const thumbnail = microsite?.profilePic;
  if (!microsite) {
    return res.status(400).send({
      state: 'failed',
      message: 'Microsite not found',
    });
  }

  // const downloadThumbnail = await downloadImage(
  //   thumbnail,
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
  const uploadFile = await cloudinary.uploader.upload(passFile, {
    resource_type: 'raw',
    folder: 'pass',
  });

  //await fs.promises.unlink('./passModels/custom.pass/thumbnail@2x.png');

  microsite.pkPassUrl = uploadFile.secure_url;
  await microsite?.save();

  const cachedResults = await getDataFromRedis(microsite?.parentId);
  const userCache = JSON.parse(cachedResults);

  if (cachedResults) {
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === microsite._id
    );

    if (micrositeIndex != -1) {
      userCache.microsites[micrositeIndex].pkPassUrl = uploadFile.secure_url;
      await setDataInRedis(microsite?.parentId, userCache);
    }
  }
  return res.status(200).send({
    state: 'success',
    message: 'Pass created',
    data: uploadFile.secure_url,
  });
});

module.exports = {
  createMicrosite,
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
  createEmbedVideo,
  createSubscriber,
  updateEmbedVideo,
  deleteEmbedVideo,
  tapCounter,
  bypassOnOff,
  addPKPass,
  createQrCode,
  updateUsername,
  checkUsername,
  activateQrCode,
  customIconQr,
  activateNFC,
  createPkPass,
};
