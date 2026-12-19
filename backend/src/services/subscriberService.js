const Subscriber = require('../models/Subscriber');
const Microsite = require('../models/Microsite');
const User = require('../models/User');
const AppError = require('../utils/appError');
const { getDataFromRedis, setDataInRedis } = require('../utils/redis');

exports.createSubscriber = async (subscriberData) => {
  console.log('subscriber', subscriberData);
  const session = await Subscriber.startSession();
  session.startTransaction();

  try {
    const { micrositeId, parentId } = subscriberData;

    const [microsite, parent] = await Promise.all([
      Microsite.findById(micrositeId).session(session),
      User.findById(parentId).session(session),
    ]);

    if (!microsite || !parent) {
      throw new AppError('Microsite or parent user not found', 404);
    }

    const newSubscriber = new Subscriber(subscriberData);

    await newSubscriber.save({ session });

    parent.subscriber.push(newSubscriber._id);
    await parent.save({ session });

    await session.commitTransaction();

    // Update Redis cache
    const cachedData = await getDataFromRedis(parent);
    if (cachedData) {
      const userData = JSON.parse(cachedData);
      userData.subscriber.push(newSubscriber);
      await setDataInRedis(parentId, userData);
      return newSubscriber;
    }

    return newSubscriber;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getSubscribers = async (parentId) => {
  const subscribers = await Subscriber.find({ parentId });
  return subscribers;
};

exports.getSubscribersByMicrosite = async (micrositeId) => {
  const microsite = await Microsite.findById(micrositeId).populate(
    'subscribers'
  );
  if (!microsite) {
    throw new AppError('Microsite not found', 404);
  }
  return microsite.subscribers;
};
