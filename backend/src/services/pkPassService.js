const { PKPass } = require('passkit-generator');
const fs = require('file-system');
const Microsite = require('../models/Microsite');
const { getDataFromRedis, setDataInRedis } = require('../utils/redis');
const AppError = require('../utils/appError');
const { makeid } = require('../utils/string');
const {
  getPassOptions,
  getPassOverrides,
  getPassOutputPath,
  PASS_NOT_CONFIGURED_MESSAGE,
} = require('../utils/passConfig');
const cloudinary = require('cloudinary').v2;

exports.addPKPass = async (micrositeId, passUrl) => {
  const microsite = await Microsite.findById(micrositeId);
  if (!microsite) {
    throw new AppError('Microsite not found', 404);
  }

  microsite.pkPassUrl = passUrl;
  await microsite.save();

  // Update Redis cache if necessary
  if (microsite.parentId) {
    const cachedResults = await getDataFromRedis(microsite.parentId.toString());
    if (cachedResults) {
      const userCache = JSON.parse(cachedResults);
      const micrositeIndex = userCache.microsites.findIndex(
        (el) => el._id === micrositeId
      );

      if (micrositeIndex >= 0) {
        userCache.microsites[micrositeIndex].pkPassUrl = passUrl;
        await setDataInRedis(microsite.parentId.toString(), userCache);
      }
    }
  }

  return microsite;
};

exports.createPkPass = async (micrositeId) => {
  const microsite = await Microsite.findById(micrositeId);
  if (!microsite || !microsite.parentId) {
    throw new AppError('Microsite not found or does not have a parent', 404);
  }

  const passOptions = getPassOptions();
  if (!passOptions) {
    throw new AppError(PASS_NOT_CONFIGURED_MESSAGE, 503);
  }

  const pass = await PKPass.from(
    passOptions,
    getPassOverrides({
      serialNumber: await makeid(10),
      foregroundColor: 'rgb(255, 255, 255)',
    })
  );

  pass.primaryFields.push({
    key: 'event',
    label: 'NAME',
    value: microsite.name,
  });

  pass.secondaryFields.push({
    key: 'loc',
    label: 'Bio',
    value: microsite.bio,
  });

  pass.backFields.push({
    key: 'website',
    label: 'Visit Swop Website',
    value: 'https://swopme.co',
  });

  pass.setBarcodes({
    message: microsite.profileUrl,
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

  microsite.pkPassUrl = uploadFile.secure_url;
  await microsite.save();

  // Update Redis cache
  const cachedResults = await getDataFromRedis(microsite.parentId.toString());
  if (cachedResults) {
    const userCache = JSON.parse(cachedResults);
    const micrositeIndex = userCache.microsites.findIndex(
      (el) => el._id === micrositeId
    );

    if (micrositeIndex !== -1) {
      userCache.microsites[micrositeIndex].pkPassUrl = uploadFile.secure_url;
      await setDataInRedis(microsite.parentId.toString(), userCache);
    }
  }

  return microsite.pkPassUrl;
};
