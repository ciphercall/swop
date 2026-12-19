const {
  SocialSmall,
  Contact,
  Product,
  SocialLarge,
  InfoBar,
  Blog,
  EnsDomain,
  Video,
  EmbedVideo,
  RedeemLink,
  Referral,
  Microsite,
  Audio,
} = require('../models');
const MarketPlace = require('../models/MarketPlace');
const { getDataFromRedis, setDataInRedis } = require('../utils/redis');
const AppError = require('../utils/appError');
const { fetchEnsData } = require('../helper/microsite/ens');

exports.createSocialMedia = async (socialType, micrositeId, socialData) => {
  const modelMap = new Map([
    ['socialTop', SocialSmall],
    ['contact', Contact],
    ['product', Product],
    ['socialLarge', SocialLarge],
    ['infoBar', InfoBar],
    ['blog', Blog],
    ['ensDomain', EnsDomain],
    ['audio', Audio],
    ['video', Video],
    ['videoUrl', EmbedVideo],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
  ]);

  const Model = modelMap.get(socialType);
  if (!Model) {
    throw new AppError('Invalid social media type', 400);
  }

  const session = await Model.startSession();
  session.startTransaction();

  const microsite = await Microsite.findById(micrositeId).session(session);

  try {
    if (socialType === 'ensDomain') {
      const data = await fetchEnsData(socialData.domain);
      if (!data) {
        throw new AppError('Failed to fetch ENS data', 500);
      }
      socialData = {
        ...socialData,
        address: data.ethAddress,
        ensData: data.ensData,
      };

      microsite.ens = data.ens;
      microsite.ethAddress = data.ethAddress;
      microsite.ensData = data.ensData;
    }

    const social = await Model.create({ micrositeId, ...socialData });

    if (!microsite || !social) {
      throw new AppError('Social creation failed', 500);
    }

    microsite.info[socialType].push(social._id);
    await microsite.save({ session });

    await session.commitTransaction();

    // Retrieve cached data
    const cachedData = await getDataFromRedis(microsite.parentId?.toString());

    if (cachedData) {
      console.log('ht');
      const userData = JSON.parse(cachedData);
      const micrositeIndex = userData.microsites.findIndex(
        (m) => m._id.toString() === micrositeId
      );

      if (micrositeIndex !== -1) {
        if (!userData.microsites[micrositeIndex].info[socialType]) {
          userData.microsites[micrositeIndex].info[socialType] = [];
        }
        userData.microsites[micrositeIndex].info[socialType].push(social);
        userData.microsites[micrositeIndex].ens = microsite.ens;
        userData.microsites[micrositeIndex].ethAddress = microsite.ethAddress;
        userData.microsites[micrositeIndex].ensData = microsite.ensData;
        await setDataInRedis(microsite.parentId?.toString(), userData);

        return userData;
      }
    }

    return microsite;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.updateSocialMedia = async (
  socialType,
  socialId,
  micrositeId,
  socialData
) => {
  const modelMap = new Map([
    ['socialTop', SocialSmall],
    ['contact', Contact],
    ['product', Product],
    ['socialLarge', SocialLarge],
    ['infoBar', InfoBar],
    ['blog', Blog],
    ['ensDomain', EnsDomain],
    ['audio', Audio],
    ['video', Video],
    ['videoUrl', EmbedVideo],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
  ]);

  const Model = modelMap.get(socialType);
  if (!Model) {
    throw new AppError('Invalid social media type', 400);
  }

  const session = await Model.startSession();
  session.startTransaction();
  try {
    const social = await Model.findById(socialId).session(session);
    const microsite = await Microsite.findById(micrositeId).session(session);

    if (!social || !microsite) {
      throw new AppError('Social media or microsite not found', 404);
    }

    if (socialType === 'ensDomain') {
      const data = await fetchEnsData(socialData.domain);
      if (!data) {
        throw new AppError('Failed to fetch ENS data', 500);
      }
      socialData = {
        ...socialData,
        address: data.ethAddress,
        ensData: data.ensData,
      };
    }

    const updatedSocial = await Model.findByIdAndUpdate(socialId, socialData, {
      new: true,
      runValidators: true,
    });
    await session.commitTransaction();
    // Update Redis cache
    const cachedData = await getDataFromRedis(microsite.parentId.toString());
    if (cachedData) {
      const userData = JSON.parse(cachedData);
      const micrositeIndex = userData.microsites.findIndex(
        (m) => m._id.toString() === micrositeId
      );

      if (micrositeIndex !== -1) {
        const socialArr = userData.microsites[micrositeIndex].info[socialType];
        const socialIndex = socialArr.findIndex(
          (s) => s._id.toString() === socialId
        );

        if (socialIndex !== -1) {
          userData.microsites[micrositeIndex].info[socialType][socialIndex] =
            updatedSocial;
          await setDataInRedis(microsite.parentId.toString(), userData);

          return userData;
        }
      }
    }

    return updatedSocial;
  } catch (error) {
    await session.abortTransaction();
    throw new AppError(error.message, 500);
  } finally {
    session.endSession();
  }
};

exports.deleteSocialMedia = async (socialType, socialId, micrositeId) => {
  // Normalize the socialType for compatibility
  if (socialType === 'marketplace') {
    socialType = 'marketPlace'; // Convert to the database field name
  }

  const modelMap = new Map([
    ['socialTop', SocialSmall],
    ['contact', Contact],
    ['product', Product],
    ['socialLarge', SocialLarge],
    ['infoBar', InfoBar],
    ['blog', Blog],
    ['ensDomain', EnsDomain],
    ['audio', Audio],
    ['video', Video],
    ['videoUrl', EmbedVideo],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
    ['marketPlace', MarketPlace], // Corrected to match the normalized name
  ]);

  const Model = modelMap.get(socialType);
  if (!Model) {
    throw new AppError('Invalid social media type', 400);
  }

  const session = await Model.startSession();
  session.startTransaction();

  try {
    const social = await Model.findById(socialId).session(session);
    const microsite = await Microsite.findById(micrositeId).session(session);

    if (!social || !microsite) {
      throw new AppError('Social media or microsite not found', 404);
    }

    // Ensure microsite.info[socialType] is initialized
    microsite.info[socialType] = microsite.info[socialType] || [];

    const filteredSocials = microsite.info[socialType]
      .filter(Boolean)
      .filter((s) => s.toString() !== socialId.toString());

    if (socialType === 'marketPlace') {
      // Additional handling for marketplace
      microsite.marketPlace = microsite.marketPlace || [];
      if (microsite.marketPlace.some((m) => m._id.toString() === socialId.toString())) {
        microsite.marketPlace = microsite.marketPlace.filter(
          (m) => m._id.toString() !== socialId.toString()
        );
      }
    }

    if (social.active) {
      microsite.direct = null;
    }

    microsite.info[socialType] = filteredSocials;
    await microsite.save({ session });
    await social.remove({ session });

    await session.commitTransaction();

    // Update Redis cache
    const cachedData = await getDataFromRedis(microsite.parentId.toString());
    if (cachedData) {
      const userData = JSON.parse(cachedData);
      const micrositeIndex = userData.microsites.findIndex(
        (m) => m._id.toString() === micrositeId
      );

      if (micrositeIndex !== -1) {
        const socialArr = userData.microsites[micrositeIndex].info[socialType] || [];
        const filteredSocialArr = socialArr.filter(
          (s) => s._id.toString() !== socialId
        );

        userData.microsites[micrositeIndex].info[socialType] =
          filteredSocialArr;

        if (socialType === 'marketPlace') {
          // Update marketplace in cache
          const marketArr = userData.microsites[micrositeIndex].marketPlace || [];
          userData.microsites[micrositeIndex].marketPlace = marketArr.filter(
            (m) => m._id.toString() !== socialId
          );
        }

        if (userData.microsites[micrositeIndex].direct?._id === socialId) {
          userData.microsites[micrositeIndex].direct = null;
        }

        await setDataInRedis(microsite.parentId.toString(), userData);

        return userData;
      }
    }

    return microsite;
  } catch (error) {
    await session.abortTransaction();
    throw new AppError(error.message, 500);
  } finally {
    session.endSession();
  }
};

exports.bypassOnOff = async (micrositeId, socialType, socialId, status) => {
  const modelMap = new Map([
    ['socialTop', SocialSmall],
    ['contact', Contact],
    ['product', Product],
    ['socialLarge', SocialLarge],
    ['infoBar', InfoBar],
    ['blog', Blog],
    ['ensDomain', EnsDomain],
    ['audio', Audio],
    ['video', Video],
    ['videoUrl', EmbedVideo],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
  ]);

  const Model = modelMap.get(socialType);
  if (!Model) {
    throw new AppError('Invalid social media type', 400);
  }

  const session = await Model.startSession();
  session.startTransaction();

  try {
    const social = await Model.findById(socialId).session(session);
    const microsite = await Microsite.findById(micrositeId).session(session);

    if (!social || !microsite) {
      throw new AppError('Social media or microsite not found', 404);
    }

    social.active = status;
    await social.save({ session });

    if (status) {
      microsite.direct = socialId;
    } else if (
      microsite.direct &&
      microsite.direct.toString() === socialId.toString()
    ) {
      microsite.direct = null;
    }

    await microsite.save({ session });

    await session.commitTransaction();

    // Update Redis cache
    const cachedData = await getDataFromRedis(microsite.parentId.toString());
    if (cachedData) {
      const userData = JSON.parse(cachedData);
      const micrositeIndex = userData.microsites.findIndex(
        (m) => m._id.toString() === micrositeId
      );
      if (micrositeIndex !== -1) {
        const socialIndex = userData.microsites[micrositeIndex].info[
          socialType
        ].findIndex((s) => s._id.toString() === socialId);
        if (socialIndex !== -1) {
          userData.microsites[micrositeIndex].info[socialType][
            socialIndex
          ].active = status;
        }
        userData.microsites[micrositeIndex].direct = status ? socialId : null;
        await setDataInRedis(microsite.parentId.toString(), userData);
        return userData;
      }
    }

    return microsite;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.createParentMicrositeSocial = async (
  micrositeId,
  socialTop,
  socialLarge,
  infoBar,
  contact,
  parentSession
) => {
  const modelMap = new Map([
    ['socialTop', SocialSmall],
    ['contact', Contact],
    ['product', Product],
    ['socialLarge', SocialLarge],
    ['infoBar', InfoBar],
    ['blog', Blog],
    ['ensDomain', EnsDomain],
    ['audio', Audio],
    ['video', Video],
    ['videoUrl', EmbedVideo],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
  ]);

  const session = parentSession;
  const shouldManageTransaction = !parentSession;

  if (shouldManageTransaction) {
    session.startTransaction();
  }

  try {
    const microsite = await Microsite.findById(micrositeId).session(session);

    if (!microsite) {
      throw new AppError('Microsite not found', 404);
    }

    const socialTopArr = [];
    if (socialTop.length > 0) {
      const Model = modelMap.get('socialTop');
      // loop through the socialTop array and create the socialTop
      for (const social of socialTop) {
        const createdSocial = await Model.create({ micrositeId, ...social });
        socialTopArr.push(createdSocial);
        microsite.info.socialTop.push(createdSocial._id);
      }

      await microsite.save({ session });
    }

    const socialLargeArr = [];
    if (socialLarge.length > 0) {
      const Model = modelMap.get('socialLarge');
      // loop through the socialLarge array and create the socialLarge
      for (const social of socialLarge) {
        const createdSocial = await Model.create({ micrositeId, ...social });
        socialLargeArr.push(createdSocial);
        microsite.info.socialLarge.push(createdSocial._id);
      }

      await microsite.save({ session });
    }

    const infoBarArr = [];
    if (infoBar.length > 0) {
      const Model = modelMap.get('infoBar');
      // loop through the infoBar array and create the infoBar
      for (const social of infoBar) {
        const createdSocial = await Model.create({ micrositeId, ...social });
        infoBarArr.push(createdSocial);
        microsite.info.infoBar.push(createdSocial._id);
      }

      await microsite.save({ session });
    }

    const contactArr = [];
    if (contact) {
      const Model = modelMap.get('contact');
      const createdSocial = await Model.create({ micrositeId, ...contact });
      contactArr.push(createdSocial);
      microsite.info.contact.push(createdSocial._id);
      await microsite.save({ session });
    }

    if (shouldManageTransaction) {
      await session.commitTransaction();
    }

    // Redis cache update logic remains the same
    const cachedData = await getDataFromRedis(microsite.parentId.toString());
    if (cachedData) {
      const userData = JSON.parse(cachedData);
      const micrositeIndex = userData.microsites.findIndex(
        (m) => m._id.toString() === micrositeId
      );

      if (micrositeIndex !== -1) {
        userData.microsites[micrositeIndex].info.socialTop = socialTopArr;
        userData.microsites[micrositeIndex].info.socialLarge = socialLargeArr;
        userData.microsites[micrositeIndex].info.infoBar = infoBarArr;
        userData.microsites[micrositeIndex].info.contact = contactArr;
        await setDataInRedis(microsite.parentId.toString(), userData);

        return userData;
      }
    }

    return microsite;
  } catch (error) {
    if (shouldManageTransaction) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    if (shouldManageTransaction) {
      session.endSession();
    }
  }
};
