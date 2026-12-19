const MicrositeQRCode = require('../models/MicrositeQrCode');
const QrcodeNFC = require('../models/QrcodeNFC');
const Microsite = require('../models/Microsite');
const { generateAndEncodeQrCode } = require('../helper/microsite/qrcode');
const qrStyle = require('../utils/customQrData');
const AppError = require('../utils/appError');
const { getDataFromRedis, setDataInRedis } = require('../utils/redis');
exports.createQrCode = async (
  micrositeId,
  qrstyleData,
  currentUrl,
  overLayImage,
  styleType
) => {
  const session = await MicrositeQRCode.startSession();
  session.startTransaction();

  try {
    const qrcode = await generateAndEncodeQrCode(qrstyleData);

    const microsite = await Microsite.findOneAndUpdate(
      { _id: micrositeId },
      { $set: { qrcodeUrl: qrcode } },
      { new: true }
    );

    if (!microsite) {
      throw new AppError('Microsite not found', 404);
    }

    const isNewMicrositeQrAvailable = await MicrositeQRCode.findOne({
      microsite: micrositeId,
    });

    if (isNewMicrositeQrAvailable?.qrcodeUrl) {
      const qrCode = await MicrositeQRCode.findOneAndUpdate(
        { microsite: micrositeId },
        {
          $set: {
            qrDotColor: qrstyleData.dotsOptions.color,
            backgroundColor: qrstyleData.backgroundOptions.color,
            qrCodeSvgName: styleType,
            overLayImage,
          },
        },
        { new: true, upsert: true }
      );

      if (microsite.parentId) {
        const cachedResults = await getDataFromRedis(
          microsite.parentId.toString()
        );
        if (cachedResults) {
          const userCache = JSON.parse(cachedResults);
          const micrositeIndex = userCache.microsites.findIndex(
            (el) => el._id === micrositeId
          );
          userCache.microsites[micrositeIndex].qrcodeUrl = microsite.qrcodeUrl;
          userCache.microsites[micrositeIndex].qrCodeStyle = qrCode;

          await setDataInRedis(microsite.parentId.toString(), userCache);

          return {
            redisCache: true,
            state: 'success',
            message: 'QR code created',
            data: userCache,
          };
        }
      }
      return {
        redisCache: false,
        state: 'success',
        message: 'QR code created',
        data: microsite,
      };
    } else {
      const newMicrositeQr = new MicrositeQRCode({
        microsite: micrositeId,
        qrCodeUrl: currentUrl,
        qrDotColor: qrstyleData.dotsOptions.color ?? 'black',
        qrCodeSvgName: styleType,
        overLayImage,
        backgroundColor: qrstyleData.backgroundOptions.color ?? '#ffffff',
      });
      await newMicrositeQr.save();

      if (microsite.parentId) {
        const cachedResults = await getDataFromRedis(
          microsite.parentId.toString()
        );
        if (cachedResults) {
          const userCache = JSON.parse(cachedResults);
          const micrositeIndex = userCache.microsites.findIndex(
            (el) => el._id === micrositeId
          );

          userCache.microsites[micrositeIndex].qrcodeUrl = microsite.qrcodeUrl;
          userCache.microsites[micrositeIndex].qrCodeStyle = newMicrositeQr;
          await setDataInRedis(microsite.parentId.toString(), userCache);

          return {
            redisCache: true,
            state: 'success',
            message: 'QR code created',
            data: userCache,
          };
        }
        return {
          redisCache: false,
          state: 'success',
          message: 'QR code created',
          data: microsite,
        };
      }
    }
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getQrCode = async (micrositeId) => {
  const qrCode = await MicrositeQRCode.findOne({ microsite: micrositeId });

  if (!qrCode) {
    throw new AppError('Qr code not found', 404);
  }

  return qrCode;
};

exports.saveNewQr = async (microsite) => {
  const qr = await MicrositeQRCode.create({
    microsite: microsite._id,
    qrCodeUrl: microsite.profileUrl,
    qrDotColor: qrStyle.dotsOptions.color,
    qrCodeSvgName: 'style1',
    overLayImage:
      'https://res.cloudinary.com/bayshore/image/upload/v1727760981/qr-logo_mwasoz_oqmux8.png',
    backgroundColor: qrStyle.backgroundOptions.color,
  });
  return qr;
};

exports.activateQrCode = async (qrcodeUrl, micrositeId, micrositeUrl) => {
  const qrcode = await QrcodeNFC.findOne({ qrcodeUrl });
  if (qrcode?.micrositeId) {
    throw new AppError('This QR code is already activated', 400);
  }

  if (qrcode) {
    qrcode.micrositeId = micrositeId;
    qrcode.micrositeUrl = micrositeUrl;
    await qrcode.save();
    return { state: 'success', message: 'Activated successfully' };
  }

  throw new AppError('QR code not found', 404);
};
