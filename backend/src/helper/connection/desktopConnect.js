const DefaultConnection = require('../../models/DefaultConnection');
const Microsite = require('../../models/Microsite');
// const { merge } = require('../../routes/web/v1/feed');

// const Microsite = require('../../models/Microsite');
// const { getMicrositeInfos } = require('../microsite/index');

const desktopConnect = async ({ following }) => {
  const defaultConnection = await DefaultConnection.find({});

  const defaultMicrositesPromises = defaultConnection.map(async (item) => {
    const { childId, lat, lng, address, date } = item;
    // const exist = await Microsite.findById(childId);
    const micrositeData = await Microsite.findById(childId).select('_id name');
    if (micrositeData) {
      // const info = await getMicrositeInfos(childId);
      return {
        _id: micrositeData._id,
        name: micrositeData.name,
        lat,
        lng,
        address,
        date,
        // email: null,
        // phoneNumber: null,
      };
    }
    // return null;
  });

  const followingMicrositesPromises = following.map(async (item) => {
    const { _id, lat, lng, address, date } = item;
    const micrositeData = await Microsite.findById(_id).select('_id name');
    if (micrositeData) {
      // const info = await getMicrositeInfos(_id);

      return {
        _id: micrositeData._id,
        name: micrositeData.name,
        lat,
        lng,
        address,
        date,
        // email: null,
        // phoneNumber: null,
      };
    }
    // return null;
  });

  const defaultMicrosites = await Promise.all(defaultMicrositesPromises);
  const followingMicrosites = await Promise.all(followingMicrositesPromises);

  // Filter out the null values
  const defaultList = defaultMicrosites.filter(
    (item) => item !== null || item !== undefined
  );
  const followingList = followingMicrosites.filter(
    (item) => item !== null || item !== undefined
  );

  const mergeFollowing = [...defaultList, ...followingList];

  // const connectionsList = {
  //   connectionData: mergeFollowing,
  // };

  const filteredMerge = mergeFollowing.filter(
    (mergeData) => mergeData !== undefined
  );
  // console.log('filteredMerge', filteredMerge);

  return filteredMerge;
};

module.exports = { desktopConnect };
