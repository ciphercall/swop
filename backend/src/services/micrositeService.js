const {
  User,
  Microsite,
  SocialLarge,
  SocialSmall,
  InfoBar,
  Contact,
  Product,
  Url,
  EmbedVideo,
  Video,
  Audio,
  Blog,
  EnsDomain,
  RedeemLink,
  Referral,
  Campaign,
  Points,
} = require('../models');
const qrcodeServices = require('./qrCodeService');
const AppError = require('../utils/appError');
const qrStyle = require('../utils/customQrData');
const { fetchEnsData } = require('../helper/microsite/ens');
const { getDataFromRedis, setDataInRedis } = require('../utils/redis');
const { generateAndEncodeQrCode } = require('../helper/microsite/qrcode');
const { randomNumber, makeid } = require('../utils/string');
const { getConversationList } = require('../utils/getConversationPeerList');
const { getEnsDataByAddress } = require('../helper/microsite/ens');
const { getMicrositeByEns } = require('../helper/wallet/microsite');

exports.getParent = async (id) => {
  const user = await User.findById(id);
  return user;
};

exports.getMicrositeById = async (id) => {
  const microsite = await Microsite.findById(id);
  return microsite;
};

exports.getMicrositeByUsername = async (username) => {
  const microsite = await Microsite.findOne({ username });
  return microsite;
};

exports.getAllMicrositesById = async (ids) => {
  const microsites = await Microsite.find({ _id: { $in: ids } });
  return microsites;
};

exports.createMicrosite = async (micrositeData) => {
  const { name, ens, primary, parentId } = micrositeData;
  const parent = await User.findById(parentId);
  if (!parent) {
    throw new AppError('Parent user not found', 404);
  }

  const splitName = name.includes(' ') ? name.split(' ') : [name];
  let username = splitName[0].toLowerCase();
  username = username.replace(/[^\w\s]/gi, '');

  const isUsernameTaken = await Microsite.findOne({ username });
  if (isUsernameTaken) {
    username = `${username}${makeid(4)}`;
  }

  const url = new Url({
    currentUrl: `https://swopme.app/sp/${username}`,
    originalUrl: `https://swopme.app/sp/${username}`,
    slug: username,
  });

  await url.save();

  const qrstyleData = { ...qrStyle, data: url.currentUrl };
  const qrcode = await generateAndEncodeQrCode(qrstyleData);

  const preparedMicrositeData = {
    ...micrositeData,
    username: url.slug,
    profileUrl: url.currentUrl,
    qrcodeUrl: qrcode,
    info: {
      socialTop: [],
      videoUrl: [],
      socialLarge: [],
      product: [],
      infoBar: [],
      contact: [],
    },
  };

  if (ens) {
    const ensData = await fetchEnsData(ens);
    if (!ensData) {
      throw new AppError('ENS name not found', 400);
    }
    Object.assign(preparedMicrositeData, ensData);
  }

  // Retrieve cached data
  const cachedData = await getDataFromRedis(parent._id.toString());
  const userData = cachedData ? JSON.parse(cachedData) : { microsites: [] };

  // Handle primary microsite logic
  const currentPrimary = userData.microsites.find((el) => el.primary);

  if (primary && currentPrimary && !ens) {
    preparedMicrositeData.ens = currentPrimary.ens;
    preparedMicrositeData.ethAddress = currentPrimary.ethAddress;
    preparedMicrositeData.ensData = currentPrimary.ensData;
  }

  const session = await Microsite.startSession();
  session.startTransaction();

  try {
    const microsite = new Microsite(preparedMicrositeData);
    await microsite.save({ session });

    // Add qrcode data to micrositeQrcode model
    const newQr = await qrcodeServices.saveNewQr(microsite);
    microsite.qrCodeStyle = newQr;

    if (primary) {
      if (currentPrimary) {
        await Microsite.findOneAndUpdate(
          { _id: currentPrimary._id },
          { $set: { primary: false, ens: '', ethAddress: '', ensData: null } },
          { session }
        );

        const currentPrimaryIndex = userData.microsites.findIndex(
          (el) => el._id === currentPrimary._id
        );
        if (currentPrimaryIndex !== -1) {
          userData.microsites[currentPrimaryIndex] = {
            ...currentPrimary,
            primary: false,
            ens: '',
            ethAddress: '',
            ensData: null,
          };
        }
      }
      parent.primaryMicrosite = microsite._id;
    }

    parent.microsites.push(microsite._id);
    await parent.save({ session });

    await session.commitTransaction();

    // Update Redis cache
    userData.microsites.push(microsite);
    await setDataInRedis(parent._id.toString(), userData);

    return { microsite, userData };
  } catch (error) {
    console.log('error', error);
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.updateMicrosite = async (micrositeId, updateData) => {
  const session = await Microsite.startSession();
  session.startTransaction();

  try {
    const microsite = await Microsite.findById(micrositeId);
    if (!microsite) {
      throw new AppError(`Microsite Id: ${micrositeId} not found`, 404);
    }

    const { ens, primary } = updateData;

    let ensData = {};
    if (ens) {
      ensData = await fetchEnsData(ens);
      if (!ensData) {
        throw new AppError('ENS name not found', 400);
      }
      updateData = {
        ...updateData,
        ...ensData,
      };
    }

    const user = await User.findById(microsite.parentId);
    if (!user) {
      throw new AppError('Parent user not found', 404);
    }

    const currentPrimary = await Microsite.findOne({
      parentId: microsite.parentId,
      primary: true,
    });

    if (primary !== undefined) {
      if (primary) {
        // If setting this microsite as primary
        if (currentPrimary && currentPrimary._id.toString() !== micrositeId) {
          // Update the current primary microsite
          await Microsite.findByIdAndUpdate(
            currentPrimary._id,
            {
              $set: { primary: false, ens: '', ethAddress: '', ensData: null },
            },
            { session }
          );
        }
        user.primaryMicrosite = micrositeId;
      } else if (
        currentPrimary &&
        currentPrimary._id.toString() === micrositeId
      ) {
        // If unsetting the current primary microsite
        if (user.microsites.length === 1) {
          throw new AppError('At least one primary website required', 400);
        }
        user.primaryMicrosite = null;
      }
    }

    // Update the microsite
    Object.assign(microsite, updateData);
    await microsite.save({ session });

    // Save user changes if any
    await user.save({ session });

    await session.commitTransaction();

    // Retrieve cached data
    const cachedData = await getDataFromRedis(microsite.parentId.toString());
    const userData = cachedData ? JSON.parse(cachedData) : { microsites: [] };
    if (cachedData) {
      const micrositeIndex = userData.microsites.findIndex(
        (m) => m._id.toString() === micrositeId
      );
      if (micrositeIndex !== -1) {
        userData.microsites[micrositeIndex] = {
          ...userData.microsites[micrositeIndex],
          ...updateData,
        };
      }
      if (primary !== undefined) {
        if (primary) {
          userData.primaryMicrosite = micrositeId;
          if (currentPrimary && currentPrimary._id.toString() !== micrositeId) {
            const oldPrimaryIndex = userData.microsites.findIndex(
              (m) => m._id.toString() === currentPrimary._id.toString()
            );
            if (oldPrimaryIndex !== -1) {
              userData.microsites[oldPrimaryIndex].primary = false;
              userData.microsites[oldPrimaryIndex].ens = '';
              userData.microsites[oldPrimaryIndex].ethAddress = '';
              userData.microsites[oldPrimaryIndex].ensData = null;
            }
          }
        } else if (
          currentPrimary &&
          currentPrimary._id.toString() === micrositeId
        ) {
          userData.primaryMicrosite = null;
        }
      }
      await setDataInRedis(microsite.parentId.toString(), userData);
    }

    return userData;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.deleteMicrosite = async (micrositeId) => {
  const session = await Microsite.startSession();
  session.startTransaction();

  try {
    const microsite = await Microsite.findById(micrositeId);
    if (!microsite) {
      throw new AppError(`Microsite Id: ${micrositeId} not found`, 404);
    }

    const user = await User.findById(microsite.parentId.toString());
    if (!user) {
      throw new AppError(
        `User Id: ${microsite.parentId.toString()} not found`,
        404
      );
    }

    // Remove microsite from user's microsites array
    user.microsites = user.microsites.filter(
      (id) => id.toString() !== micrositeId
    );

    // If this was the primary microsite, unset it
    if (
      user.primaryMicrosite &&
      user.primaryMicrosite.toString() === micrositeId
    ) {
      user.primaryMicrosite = null;
    }

    await user.save({ session });

    // Delete associated data
    const { socialTop, socialLarge, infoBar, product, contact } =
      microsite.info;

    if (socialTop && socialTop.length) {
      await SocialSmall.deleteMany({ _id: { $in: socialTop } }, { session });
    }
    if (socialLarge && socialLarge.length) {
      await SocialLarge.deleteMany({ _id: { $in: socialLarge } }, { session });
    }
    if (infoBar && infoBar.length) {
      await InfoBar.deleteMany({ _id: { $in: infoBar } }, { session });
    }
    if (contact && contact.length) {
      await Contact.deleteMany({ _id: { $in: contact } }, { session });
    }
    if (product && product.length) {
      await Product.deleteMany({ _id: { $in: product } }, { session });
    }

    // Delete associated URL
    await Url.deleteOne({ slug: microsite.username }, { session });

    // Delete the microsite itself
    await microsite.delete({ session });

    // Commit the transaction
    await session.commitTransaction();

    // Update Redis cache
    const cachedData = await getDataFromRedis(user._id.toString());
    if (cachedData) {
      const userData = JSON.parse(cachedData);
      userData.microsites = userData.microsites.filter(
        (m) => m._id !== micrositeId
      );
      if (userData.primaryMicrosite === micrositeId) {
        userData.primaryMicrosite = null;
      }
      await setDataInRedis(user._id.toString(), userData);
      return userData;
    }

    return user;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.createParentMicrosite = async (parentId, name, bio, profilePic) => {
  const parent = await User.findById(parentId);
  if (!parent) {
    throw new AppError('Parent user not found', 404);
  }
  const session = await Microsite.startSession();
  session.startTransaction();

  const splitName = name.includes(' ') ? name.split(' ') : [name];
  let username = splitName[0].toLowerCase();
  username = username.replace(/[^\w\s]/gi, '');

  const isUsernameTaken = await Microsite.findOne({ username });
  if (isUsernameTaken) {
    username = `${username}${makeid(4)}`;
  }

  const url = new Url({
    currentUrl: `https://swopme.app/sp/${username}`,
    originalUrl: `https://swopme.app/sp/${username}`,
    slug: username,
  });

  await url.save();

  try {
    // Generate profile URL and QR code
    const qrstyleData = { ...qrStyle, data: url.currentUrl };
    const qrcode = await generateAndEncodeQrCode(qrstyleData);

    const micrositeData = {
      parentId,
      name,
      username: url.slug,
      profileUrl: url.currentUrl,
      qrcodeUrl: qrcode,
      info: {
        socialTop: [],
        videoUrl: [],
        socialLarge: [],
        product: [],
        infoBar: [],
        contact: [],
      },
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

    const microsite = new Microsite(micrositeData);
    await microsite.save({ session });

    // Add qrcode data to micrositeQrcode model
    const newQr = await qrcodeServices.saveNewQr(microsite);

    microsite.qrCodeStyle = newQr;

    parent.microsites.push(microsite._id);
    parent.primaryMicrosite = microsite._id;
    await parent.save({ session });

    await session.commitTransaction();

    return microsite;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.activateNFC = async (micrositeId, nfcSerialNo) => {
  const microsite = await Microsite.findById(micrositeId);
  if (!microsite) {
    throw new AppError('Microsite not found', 404);
  }

  microsite.nfcSerialNo = nfcSerialNo;
  await microsite.save();
  return { state: 'success', message: 'Activated successfully' };
};

exports.tapCounter = async (
  parentId,
  micrositeId,
  isSocial,
  socialTypes,
  socialId
) => {
  const session = await Microsite.startSession();
  session.startTransaction();

  try {
    const microsite = await Microsite.findById(micrositeId).session(session);
    if (!microsite) {
      throw new AppError('Microsite not found', 404);
    }

    // Increment tap count
    microsite.totalTap = (microsite.totalTap || 0) + 1;
    await microsite.save({ session });

    // Update user analytics
    const user = await User.findById(parentId).session(session);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    user?.tap.push({
      type: socialTypes,
      id: socialId,
      timestamp: Date.now(),
    });

    await user.save({ session });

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

      social.totalTap = (social.totalTap || 0) + 1;

      await social.save({ session });
    }

    await session.commitTransaction();

    return user;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.chatListData = async (privateKey, walletAddress) => {
  const getChat = await getConversationList(privateKey, walletAddress);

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

  return microstesChat.filter(Boolean);
};

exports.addSwopPoint = async (data) => {
  const { userId, pointType, actionKey } = data;

  try {
    // Step 1: Find the campaign by actionKey
    const campaign = await Campaign.findOne({ actionKey });

    if (
      !campaign ||
      !campaign.isActive ||
      (campaign.startDate && new Date(campaign.startDate) > new Date()) ||
      (campaign.endDate && new Date(campaign.endDate) < new Date())
    ) {
      return null;
    }

    // Step 2: Find the corresponding pointType in the campaign's pointsList
    const pointEntry = campaign.pointsList.find((p) => p.title === pointType);

    if (!pointEntry) {
      return null;
    }

    // Step 3: Retrieve the point value from the campaign
    const pointValue = pointEntry.pointValue;

    // Step 4: Find or create a user's points record
    let userPoints = await Points.findOneAndUpdate(
      { userId },
      {
        $setOnInsert: {
          userId,
          availablePoints: pointValue,
          totalEarnedPoints: pointValue,
          activity: [
            {
              campaiginId: campaign._id,
              pointType,
              pointValue,
            },
          ],
        },
        $inc: {
          availablePoints: pointValue,
          totalEarnedPoints: pointValue,
        },
        $push: {
          activity: {
            campaiginId: campaign._id,
            pointType,
            pointValue,
          },
        },
      },
      { new: true, upsert: true }
    );

    // Step 5: Save updated points document (not needed with findOneAndUpdate)
    return userPoints;
  } catch (error) {
    return null;
  }
};
