const {
  User,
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
  Subscriber,
  Url,
  Connection,
  DeleteUser,
} = require('../models');
const { getDataFromRedis, setDataInRedis } = require('../utils/redis');
const AppError = require('../utils/appError');
exports.createUser = async (data) => {
  const user = await User.create(data);
  return user;
};

exports.getUserById = async (id) => {
  const user = await User.findById(id);
  return user;
};

exports.addMicrositeToUser = async (userId, micrositeId) => {
  const user = await User.findById(userId);
  user.microsites.push(micrositeId);
  await user.save();
};

exports.updateUserCache = async (userId, microsite) => {
  const cachedResults = await getDataFromRedis(userId);
  const updateCache = cachedResults ? JSON.parse(cachedResults) : null;

  if (updateCache) {
    updateCache.microsites.push(microsite);
    await setDataInRedis(userId, updateCache);
  }

  return updateCache;
};

exports.deleteUser = async (userId) => {
  const session = await User.startSession();
  session.startTransaction();

  try {
    // Find the user
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Delete associated microsites and their components
    for (const micrositeId of user.microsites) {
      const microsite = await Microsite.findById(micrositeId);
      if (microsite) {
        // Define model mapping for social types
        const socialTypesToModel = {
          socialTop: SocialSmall,
          socialLarge: SocialLarge,
          infoBar: InfoBar,
          product: Product,
          contact: Contact,
          videoUrl: EmbedVideo,
          video: Video,
          audio: Audio,
          blog: Blog,
          ensDomain: EnsDomain,
          redeemLink: RedeemLink,
          referral: Referral,
        };

        // Delete associated components for each social type
        for (const [type, Model] of Object.entries(socialTypesToModel)) {
          const socialItems = microsite.info[type];
          if (socialItems && socialItems.length) {
            await Model.deleteMany({ _id: { $in: socialItems } }, { session });
          }
        }

        // Delete associated URL
        await Url.deleteOne({ slug: microsite.username }, { session });

        // Delete the microsite
        await microsite.delete({ session });
      }
    }

    // Delete associated subscribers
    for (const subscriberId of user.subscriber) {
      const subscriber = await Subscriber.findById(subscriberId);
      if (subscriber) {
        await subscriber.delete({ session });
      }
    }

    // Delete user's connection
    await Connection.findOneAndDelete({ userId }, { session });

    // Create a delete user document to preserve user information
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
    await deleteUserAccount.save({ session });

    // Delete the user document
    await user.delete({ session });

    // Commit the transaction
    await session.commitTransaction();

    // Update Redis cache if exists
    const cachedData = await getDataFromRedis(userId);
    if (cachedData) {
      await setDataInRedis(userId, null);
    }

    return {
      state: 'success',
      message: 'User deleted successfully',
    };
  } catch (error) {
    await session.abortTransaction();
    throw new AppError(error.message, 500);
  } finally {
    session.endSession();
  }
};
