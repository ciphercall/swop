const catchAsync = require('../../utils/catchAsync');
const { decryptMessage } = require('../../utils/string');
const RedeemLink = require('../../models/RedeemLink');

const {
  micrositeValidation,
  subscriberValidation,
} = require('../../utils/schemaValidation');

const { isClaimed } = require('../../helper/wallet/transfer/evm');

const micrositeServices = require('../../services/micrositeService');
const pkPassServices = require('../../services/pkPassService');
const qrCodeServices = require('../../services/qrCodeService');
const subscriberServices = require('../../services/subscriberService');
//TODO:: Testing ✅
const createMicrosite = catchAsync(async (req, res) => {
  const { error } = micrositeValidation(req.body);

  if (error) return res.status(400).send(error.details[0].message);

  const result = await micrositeServices.createMicrosite(req.body);

  return res.status(200).send({
    state: 'success',
    message: 'Successfully create microsite',
    data: result.userData || result.microsite,
  });
});
//TODO:: Testing ✅
const updateMicrosite = catchAsync(async (req, res) => {
  const { _id } = req.body;

  if (!_id) {
    return res.status(400).json({
      status: 'error',
      message: 'Microsite ID is required',
    });
  }

  const result = await micrositeServices.updateMicrosite(_id, req.body);

  return res.status(200).json({
    redisCache: true,
    state: 'success',
    message: 'Info updated',
    data: result,
  });
});
//TODO:: Testing ✅
const deleteMicrosite = catchAsync(async (req, res) => {
  const { _id } = req.body;

  if (!_id) {
    return res.status(400).json({
      status: 'error',
      message: 'Microsite ID is required',
    });
  }

  const result = await micrositeServices.deleteMicrosite(_id);

  return res.status(200).json({
    redisCache: true,
    state: 'success',
    message: 'Microsite deleted successfully',
    data: result,
  });
});
//TODO:: Testing ⚠️
const activateQrCode = catchAsync(async (req, res) => {
  const { qrcodeUrl, micrositeUrl, micrositeId } = req.body;
  const result = await qrCodeServices.activateQrCode(
    qrcodeUrl,
    micrositeId,
    micrositeUrl
  );
  return res.status(200).send(result);
});
//TODO:: Testing ✅
const activateNFC = catchAsync(async (req, res) => {
  const { micrositeId, nfcSerialNo } = req.body;
  const result = await micrositeServices.activateNFC(micrositeId, nfcSerialNo);
  return res.status(200).json(result);
});
//TODO:: Testing ⚠️
const tapCounter = catchAsync(async (req, res) => {
  const { parentId, micrositeId, isSocial, socialTypes, socialId } = req.body;

  if (!parentId || !micrositeId) {
    return res.status(400).json({
      status: 'error',
      message: 'Parent ID and Microsite ID are required',
    });
  }

  const result = await micrositeServices.tapCounter(
    parentId,
    micrositeId,
    isSocial,
    socialTypes,
    socialId
  );

  res.status(200).send({
    status: 'success',
    message: 'Tap counted successfully',
    data: result,
  });
});
//TODO:: Testing ✅
const createSubscriber = catchAsync(async (req, res) => {
  const { error } = subscriberValidation(req.body);
  if (error) {
    return res.status(400).json({
      status: 'error',
      message: error.details[0].message,
    });
  }

  const newSubscriber = await subscriberServices.createSubscriber(req.body);
  res.status(200).json({
    status: 'success',
    message: 'Subscriber created successfully',
    data: { subscriber: newSubscriber },
  });
});
//TODO:: Testing ⚠️
const addPKPass = catchAsync(async (req, res) => {
  const { _id, passurl } = req.body;

  const microsite = await pkPassServices.addPKPass(_id, passurl);

  return res.status(200).send({
    redisCache: microsite.parentId ? true : false,
    state: 'success',
    message: 'Pkpass updated',
    data: microsite,
  });
});
//TODO:: Testing ⚠️
const createPkPass = catchAsync(async (req, res) => {
  const { id } = req.params;

  const microsite = await pkPassServices.createPkPass(id);

  return res.status(200).send({
    state: 'success',
    message: 'Pass created',
    data: microsite,
  });
});
//TODO:: Testing ✅
const walletChatList = catchAsync(async (req, res) => {
  const { privateKey, senderWalletAddress } = req.body;
  const ethPrivateKey = await decryptMessage(privateKey);

  const getChatList = await micrositeServices.chatListData(
    ethPrivateKey,
    senderWalletAddress
  );

  return res.status(200).json({
    state: 'success',
    data: getChatList, // Filter out null values
  });
});
//TODO:: Testing ⚠️
const isRedeemLinkValid = catchAsync(async (req, res) => {
  const { link, id } = req.body;
  const { claimed } = await isClaimed(link);
  if (claimed) {
    const redeemLink = await RedeemLink.findById(id);
    if (redeemLink) {
      const evmLink = redeemLink.evmLink;
      const updateLink = evmLink.map((el) => {
        console.log(link, el.link);
        if (el.link === link) {
          el.isClaimed = true;
        }
        return el;
      });
      redeemLink.evmLink = updateLink;
      await redeemLink.save();
    }
  }

  return res.status(200).send({
    state: 'success',
    data: claimed,
  });
});

module.exports = {
  createMicrosite,
  updateMicrosite,
  deleteMicrosite,
  addPKPass,
  activateQrCode,
  activateNFC,
  tapCounter,
  createPkPass,
  walletChatList,
  isRedeemLinkValid,
  createSubscriber,
};
