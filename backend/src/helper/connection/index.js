const DefaultConnection = require('../../models/DefaultConnection');

const Microsite = require('../../models/Microsite');
const { getMicrositeInfos } = require('../microsite/index');

const connectionInfos = async ({ followers, following }) => {
  const defaultConnection = await DefaultConnection.find({});
  const defaultMicrositesPromises = defaultConnection.map(async (item) => {
    const { childId, lat, lng, address, date } = item;
    const exist = await Microsite.findById(childId);
    if (exist) {
      const info = await getMicrositeInfos(childId);
      return {
        account: info,
        lat,
        lng,
        address,
        date,
        email: null,
        phoneNumber: null,
      };
    }
    return null;
  });

  const followersMicrositesPromises = followers.map(async (item) => {
    const { _id, lat, lng, address, date } = item;
    const exist = await Microsite.findById(_id);
    if (exist) {
      const info = await getMicrositeInfos(_id);
      return {
        account: info,
        lat,
        lng,
        address,
        date,
        email: null,
        phoneNumber: null,
      };
    }
    return null;
  });

  const followingMicrositesPromises = following.map(async (item) => {
    const { _id, lat, lng, address, date } = item;
    const exist = await Microsite.findById(_id);
    if (exist) {
      const info = await getMicrositeInfos(_id);

      return {
        account: info,
        lat,
        lng,
        address,
        date,
        email: null,
        phoneNumber: null,
      };
    }
    return null;
  });

  const defaultMicrosites = await Promise.all(defaultMicrositesPromises);
  const followersMicrosites = await Promise.all(followersMicrositesPromises);
  const followingMicrosites = await Promise.all(followingMicrositesPromises);

  // Filter out the null values
  const defaultList = defaultMicrosites.filter((item) => item !== null);
  const followersList = followersMicrosites.filter((item) => item !== null);
  const followingList = followingMicrosites.filter((item) => item !== null);

  const mergeFollowing = [...defaultList, ...followingList];

  const connectionsList = {
    followers: followersList,
    following: mergeFollowing,
    parentConnection: [],
    childConnection: mergeFollowing,
  };

  return connectionsList;
};

module.exports = { connectionInfos };
