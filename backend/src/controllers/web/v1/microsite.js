const Microsite = require('../../../models/Microsite'); // Adjust the path to your model
const catchAsync = require('../../../utils/catchAsync'); // Adjust the path to your utility

const {
  getEnsDataByAddress,
} = require('../../../helper/microsite/ens');

const { getMicrositeByEns } = require('../../../helper/wallet/microsite');

/**
 * @api {get} /microsite/:micrositeId Get Microsite Details
 * @apiVersion 1.0.0
 * @apiHeader {String} Content-Type application/json
 * @apiHeader {String} auth-token User access token
 * @apiParam {String} micrositeId Microsite id (required)
 * @apiExample
 *   url: http://localhost:8080/microsite/63392f90bfe14f652b4c66b4
 * @apiSuccessExample
 *   HTTP/1.1 200 OK
 *   {
 *     "state": "success",
 *     "message": "Microsite details retrieved successfully",
 *     "data": {
 *       "_id": "63392f90bfe14f652b4c66b4",
 *       "name": "Example Microsite",
 *       "bio": "This is an example microsite.",
 *       ...
 *     }
 *   }
 * @apiErrorExample
 * HTTP/1.1 404 Not Found
 * {
 *   "state": "error",
 *   "message": "Microsite not found",
 *   "data": {}
 * }
 */
const getMicrositeDetailsById = catchAsync(async (req, res) => {
  const { micrositeId } = req.params;
  // Populate the necessary fields in the "info" object while fetching all other fields
  const micrositeDetails = await Microsite.findById(micrositeId)
    .populate('info.socialTop')
    .populate('info.videoUrl')
    .populate('info.socialLarge')
    .populate('info.product')
    .populate('info.infoBar')
    .populate('info.contact')
    .populate('info.ensDomain')
    .populate('info.blog')
    .populate('info.audio')
    .populate('info.video')
    .populate('info.redeemLink')
    .populate('info.marketPlace')
    .populate('info.referral');
  if (!micrositeDetails) {
    return res.status(404).json({
      state: 'error',
      message: 'Microsite not found',
      data: {},
    });
  }
  res.status(200).json({
    state: 'success',
    message: 'Microsite details retrieved successfully',
    data: micrositeDetails,
  });
});

const getWithoutPopulateMicrositeDetailsById = catchAsync(async (req, res) => {
  const { micrositeId } = req.params;
  // Populate the necessary fields in the "info" object while fetching all other fields
  const micrositeDetails = await Microsite.findById(micrositeId);
  if (!micrositeDetails) {
    return res.status(404).json({
      state: 'error',
      message: 'Microsite not found',
      data: {},
    });
  }
  res.status(200).json({
    state: 'success',
    message: 'Microsite details retrieved successfully',
    data: micrositeDetails,
  });
});

const getPeerData = catchAsync(async (req, res) => {
  const { peerAddresses } = req.body;
  
  let microstesChat = [];

  if (peerAddresses.length > 0) {
    const micrositePromises = peerAddresses.map(async (address) => {

      const ensData = await getEnsDataByAddress(address);
      if (ensData) {
        const ensOwner = await getMicrositeByEns(ensData.ens);
        if (ensOwner) {
          const data = {
            _id: ensOwner._id,
            name: ensOwner.name,
            bio: ensOwner.bio,
            profilePic: ensOwner.avatar,
            profileUrl: ensOwner.profileUrl,
            ens: ensData.ens,
            ethAddress: address,
            ensData: ensData?.ensData
          };
          return data;
        }
      }
      return null;
    });

    microstesChat = await Promise.all(micrositePromises);
  }

  return res.status(200).send({
    state: 'success',
    data: microstesChat.filter(Boolean), // Filter out null values
  });
});

module.exports = {
  getMicrositeDetailsById,
  getWithoutPopulateMicrositeDetailsById,
  getPeerData
};
