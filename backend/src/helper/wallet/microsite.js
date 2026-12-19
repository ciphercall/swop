const Microsite = require('../../models/Microsite');
const EnsDomain = require('../../models/EnsDomain');

const DEFAULT_AVATAR_URL =
  'https://res.cloudinary.com/bayshore/image/upload/v1681031967/default_avatar_pxnxzs.png';

const getDomainByEns = async (ens) => EnsDomain.find({ domain: ens });

const getMicrositeById = async (micrositeId) => Microsite.findById(micrositeId);

const constructDefaultMicrositeData = (ens) => ({
  name: ens,
  avatar: DEFAULT_AVATAR_URL,
  profileUrl: null,
});

const getMicrositeByEns = async (ens) => {
  const domain = await getDomainByEns(ens);
  let micrositeData = constructDefaultMicrositeData(ens);

  if (domain.length === 0) {
    return micrositeData;
  }
  const microsite = await getMicrositeById(
    domain[domain.length - 1].micrositeId
  );

  if (microsite) {
    micrositeData = {
      _id: microsite._id,
      name: microsite.name,
      bio: microsite.bio,
      avatar: microsite.profilePic,
      profileUrl: microsite.profileUrl,
    };
  }
  return micrositeData;
};

module.exports = {
  getMicrositeByEns,
};
