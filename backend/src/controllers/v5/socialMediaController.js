const socialMediaServices = require('../../services/socialMediaService');
const catchAsync = require('../../utils/catchAsync');

//TODO:: Testing ✅
exports.createSocialMedia = catchAsync(async (req, res) => {
  const { contentType, micrositeId, ...socialData } = req.body;
  console.log('socialdata', req.body);

  const social = await socialMediaServices.createSocialMedia(
    contentType,
    micrositeId,
    socialData
  );

  res.status(200).json({
    status: 'success',
    message: `Successfully created ${contentType} social media`,
    data: social,
  });
});
//TODO:: Testing ✅
exports.updateSocialMedia = catchAsync(async (req, res) => {
  const { contentType, _id, micrositeId, ...socialData } = req.body;
  const result = await socialMediaServices.updateSocialMedia(
    contentType,
    _id,
    micrositeId,
    socialData
  );

  res.status(200).json({
    status: 'success',
    message: `Successfully updated ${contentType} social media`,
    data: result,
  });
});

//TODO:: Testing ✅
exports.deleteSocialMedia = catchAsync(async (req, res) => {
  const { contentType, _id, micrositeId } = req.body;
  if (!contentType || !_id || !micrositeId) {
    return res.status(400).json({
      status: 'error',
      message: 'Type, ID, and Microsite ID are required',
    });
  }

  const result = await socialMediaServices.deleteSocialMedia(
    contentType,
    _id,
    micrositeId
  );

  res.status(200).send({
    state: 'success',
    message: `Successfully updated ${contentType} social media`,
    data: result,
  });
});
//TODO:: Testing ✅
exports.bypassOnOff = catchAsync(async (req, res) => {
  const { micrositeId, socialTypes, socialId, status } = req.body;

  if (!micrositeId || !socialTypes || !socialId || status === undefined) {
    return res.status(400).json({
      status: 'error',
      message: 'Missing required fields',
    });
  }

  const result = await socialMediaServices.bypassOnOff(
    micrositeId,
    socialTypes,
    socialId,
    status
  );

  res.status(200).json({
    status: 'success',
    message: `Social media ${
      status ? 'activated' : 'deactivated'
    } successfully`,
    data: result,
  });
});
