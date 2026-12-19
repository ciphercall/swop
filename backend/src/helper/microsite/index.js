const Microsite = require('../../models/Microsite');
const SocialSmall = require('../../models/SocialSmall');
const Contact = require('../../models/Contact');
const Product = require('../../models/Product');
const SocialLarge = require('../../models/SocialLarge');
const InfoBar = require('../../models/InfoBar');
const Blog = require('../../models/Blog');
const EnsDomain = require('../../models/EnsDomain');
const Audio = require('../../models/Audio');
const Video = require('../../models/Video');
const RedeemLink = require('../../models/RedeemLink');
const Referral = require('../../models/Referral');
const EmbedVideo = require('../../models/EmbedVideo');
const Url = require('../../models/Url');

const { getDataFromRedis, setDataInRedis } = require('../../utils/redis');

const { makeid } = require('../../utils/string');
const MicrositeQRCode = require('../../models/MicrositeQrCode');
const micrositeServices = require('../../services/micrositeService');

const getMicrositeInfos = async (micrositeId) => {
  const data = await Microsite.findById(micrositeId)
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
    .populate('info.referral')
    .populate('info.marketPlace');

  if (data) {
    const qrInfo = await MicrositeQRCode.findOne({ microsite: micrositeId });

    if (qrInfo) {
      data.qrCodeStyle = qrInfo;
    }
  }

  return data;
};

const createSocial = async (socialType, micrositeId, socialObj) => {
  try {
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
      ['embedVideo', EmbedVideo],
      ['redeemLink', RedeemLink],
      ['referral', Referral],
    ]);

    const Model = modelMap.get(socialType);
    if (!Model) {
      return false;
    }

    const [social, microsite] = await Promise.all([
      Model.create(socialObj),
      Microsite.findById(micrositeId),
    ]);

    if (!social || !microsite) {
      throw new Error('Social creation failed.');
    }

    let infoSocial = socialType;

    switch (socialType) {
      case 'embedVideo':
        infoSocial = 'videoUrl';
        break;
      case 'ens':
        infoSocial = 'ensDomain';
        break;

      default:
        break;
    }

    microsite.info[infoSocial].push(social._id);
    if (socialType === 'ens') {
      microsite.ens = socialObj.domain;
      microsite.ethAddress = socialObj.address;
      microsite.ensData = socialObj.ensData;
    }
    await microsite.save();

    const userId = microsite.parentId?.toString();
    const cacheResults = await getDataFromRedis(userId);
    if (cacheResults) {
      const userCache = JSON.parse(cacheResults);
      const micrositeIndex = userCache.microsites.findIndex(
        (m) => m._id.toString() === micrositeId.toString()
      );

      userCache.microsites[micrositeIndex].info[infoSocial].push(social);

      if (socialType === 'ens') {
        userCache.microsites[micrositeIndex].ens = socialObj.domain;
        userCache.microsites[micrositeIndex].ethAddress = socialObj.address;
        userCache.microsites[micrositeIndex].ensData = socialObj.ensData;
      }

      await setDataInRedis(userId, userCache);

      return {
        redisCache: true,
        data: userCache,
      };
    }

    return {
      redisCache: false,
      data: microsite,
    };
  } catch (error) {
    console.log('Error creating social', error);
    return false;
  }
};

const updateSocial = async (socialType, socialId, micrositeId, socialObj) => {
  try {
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
      ['embedVideo', EmbedVideo],
      ['redeemLink', RedeemLink],
      ['referral', Referral],
    ]);

    const Model = modelMap.get(socialType);
    if (!Model) {
      return false;
    }

    const [social, microsite] = await Promise.all([
      Model.findById(socialId),
      Microsite.findById(micrositeId),
    ]);

    if (!social || !microsite) {
      return false;
    }

    let infoSocial = socialType;

    switch (socialType) {
      case 'embedVideo':
        infoSocial = 'videoUrl';
        break;
      case 'ens':
        infoSocial = 'ensDomain';
        break;

      default:
        break;
    }

    const updatedSocial = await Model.findByIdAndUpdate(socialId, socialObj, {
      new: true,
    });

    const userId = microsite.parentId?.toString();

    const cacheResults = await getDataFromRedis(userId);

    if (cacheResults) {
      const userCache = JSON.parse(cacheResults);
      const micrositeIndex = userCache.microsites.findIndex(
        (m) => m._id.toString() === micrositeId.toString()
      );

      const socialArr = userCache.microsites[micrositeIndex].info[infoSocial];

      const socialIndex = socialArr.findIndex(
        (s) => s.toString() === socialId.toString()
      );

      userCache.microsites[micrositeIndex].info[infoSocial][socialIndex] =
        updatedSocial;

      await setDataInRedis(userId, userCache);

      return {
        redisCache: true,
        data: userCache,
      };
    }
  } catch (error) {
    return false;
  }
};

const deleteSocial = async (socialType, socialId, micrositeId) => {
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
    ['embedVideo', EmbedVideo],
    ['redeemLink', RedeemLink],
    ['referral', Referral],
  ]);

  const Model = modelMap.get(socialType);
  if (!Model) {
    return false;
  }

  const [social, microsite] = await Promise.all([
    Model.findById(socialId),
    Microsite.findById(micrositeId),
  ]);

  if (!social || !microsite) {
    return false;
  }

  let infoSocial =
    socialType === 'embedVideo'
      ? 'videoUrl'
      : socialType === 'ens'
      ? 'ensDomain'
      : socialType;

  microsite.info[infoSocial] = microsite.info[infoSocial].filter(
    (s) => s.toString() !== socialId.toString()
  );

  if (social.active) {
    microsite.direct = null;
  }

  await microsite.save();
  await social.remove();

  const userId = microsite.parentId?.toString();
  const cacheResults = await getDataFromRedis(userId);

  if (cacheResults) {
    const userCache = JSON.parse(cacheResults);
    const micrositeIndex = userCache.microsites.findIndex(
      (m) => m._id.toString() === micrositeId.toString()
    );

    userCache.microsites[micrositeIndex].info[infoSocial] =
      userCache.microsites[micrositeIndex].info[infoSocial].filter(
        (s) => s._id?.toString() !== socialId?.toString()
      );

    if (
      userCache.microsites[micrositeIndex].direct?._id === socialId.toString()
    ) {
      userCache.microsites[micrositeIndex].direct = null;
    }

    await setDataInRedis(userId, userCache);

    return {
      redisCache: true,
      data: userCache,
    };
  }

  return {
    redisCache: false,
    data: microsite,
  };
};

const profileUrl = async (name) => {
  console.log('🚀 ~ profileUrl ~ name', name);
  if (!name) return profileUrl(makeid(4));
  const splitName = name.includes(' ') ? name.split(' ') : [name];
  let username = splitName[0].toLowerCase();
  username = username.replace(/[^\w\s]/gi, '');
  const isUsernameTaken = await micrositeServices.getMicrositeByUsername(
    username
  );
  if (isUsernameTaken) {
    username = `${username}${makeid(4)}`;
  }

  const url = new Url({
    currentUrl: `https://swopme.app/sp/${username}`,
    originalUrl: `https://swopme.app/sp/${username}`,
    slug: username,
  });
  try {
    const saveUrl = await url.save();
    return saveUrl;
  } catch (err) {
    return exports.profileUrl();
  }
};

const createSocialInfo = () => ({
  socialTop: [],
  videoUrl: [],
  socialLarge: [],
  product: [],
  infoBar: [],
  contact: [],
});

const prepareMicrositeData = (info, UserProfileUrl, qrcode) => {
  const {
    name,
    bio,
    profilePic,
    brandImg,
    backgroundImg,
    gatedAccess,
    gatedInfo,
    parentId,
    theme,
    primary,
    leadCapture,
    web3enabled,
    fontColor,
    fontFamily,
    themeColor,
    backgroundColor,
  } = info;

  return {
    parentId,
    name,
    bio,
    username: UserProfileUrl.slug,
    profilePic,
    backgroundImg,
    brandImg,
    profileUrl: UserProfileUrl.currentUrl,
    qrcodeUrl: qrcode,
    gatedAccess,
    gatedInfo,
    pkPassUrl: null,
    direct: null,
    totalTap: 0,
    info: createSocialInfo(),
    theme,
    ens: '',
    ethAddress: '',
    ensData: null,
    primary,
    leadCapture,
    web3enabled,
    fontColor,
    fontFamily,
    themeColor,
    backgroundColor,
  };
};

const micrositesInfos = async (data) => {
  const microsites = await Promise.all(
    data.map(async (item) => {
      const { _id } = item;
      const info = await getMicrositeInfos(_id);
      return info;
    })
  );

  return microsites;
};

module.exports = {
  getMicrositeInfos,
  createSocial,
  updateSocial,
  deleteSocial,
  createSocialInfo,
  micrositesInfos,
  prepareMicrositeData,
  profileUrl,
};
