const ethers = require('ethers');
const axios = require('axios');
const AppError = require('../../utils/appError');
const catchAsync = require('../../utils/catchAsync');
const Microsite = require('../../models/Microsite');
const User = require('../../models/User');

const { ETHEREUM_MAINNET_URL, POLYGON_MAINNET_URL } = require('../../config');

const getMicrosite = catchAsync(async (req, res) => {
  const { username } = req.params;
  const name = username.toLowerCase();

  let microsite;
  if (name.includes('.swop.id')) {
    microsite = await Microsite.find({ ens: name })
      .sort({ updatedAt: -1 })
      .limit(1)
      .select('name bio brandImg username profilePic backgroundImg profileUrl');

    if (microsite.length === 0) {
      return res.status(404).send({
        message: 'Microsite not found',
        data: null,
      });
    }

    microsite = microsite[0];
  } else {
    const username = name.replace(/[^\w\s]/gi, '');

    microsite = await Microsite.findOne({ username }).select(
      'name bio brandImg username profilePic backgroundImg profileUrl'
    );

    if (!microsite) {
      return res.status(404).send({
        message: 'Microsite not found',
        data: null,
      });
    }
  }

  const gatedInfo = {
    ...microsite.gatedInfo,
    error: false,
    title: '',
    description: '',
    image: '',
    openseaLink: '',
  };
  if (microsite.gatedAccess && microsite.gatedInfo) {
    const { contractAddress, tokenId, network } = microsite.gatedInfo;
    const isvalid = ethers.utils.isAddress(contractAddress);

    if (!isvalid) {
      gatedInfo.error = true;
    } else {
      const url = `${
        network === 'ethereum' ? ETHEREUM_MAINNET_URL : POLYGON_MAINNET_URL
      }/getNFTMetadata?contractAddress=${contractAddress}&tokenId=${tokenId}`;

      const response = await axios.get(url);
      const result = response.data;

      if (result.error) {
        gatedInfo.error = true;
      } else {
        gatedInfo.error = false;
        gatedInfo.title = result.title;
        gatedInfo.description = result.description;
        gatedInfo.image = result.media[0].gateway;
        gatedInfo.openseaLink = `https://opensea.io/assets/${network}/${contractAddress}/${tokenId}`;
      }
    }
  }

  const updatedMicrosite = {
    ...microsite.toObject(),
    gatedInfo: { ...gatedInfo },
  };

  return res.status(200).send({
    state: 'success',
    data: updatedMicrosite,
  });
});

const isTokenHolder = catchAsync(async (req, res) => {
  const { walletAddress, contractAddress, network } = req.params;

  const baseUrl =
    network === 'ethereum' ? ETHEREUM_MAINNET_URL : POLYGON_MAINNET_URL;

  const split = (baseUrl ?? '').split('/');
  const url = `https://${split[2]}/nft/v2/${split[4]}/isHolderOfCollection?wallet=${walletAddress}&contractAddress=${contractAddress}`;

  const config = {
    method: 'get',
    url,
  };

  const response = await axios(config);
  const result = response.data;

  return res.status(200).send({
    message: 'success',
    result: {
      ...result,
      errorText: result.isHolderOfCollection
        ? ''
        : `This NFT isn't in your wallet, please click the purchase access to add it.`,
    },
  });
});

const getUserData = catchAsync(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).send({
      message: 'User not found',
    });
  }

  if (user.microsites.length === 0) {
    return res.status(200).send({
      message: 'success',
      data: user,
    });
  }

  const microsites = await Promise.all(
    user.microsites.map(async (item) => {
      const { _id } = item;
      const info = await Microsite.findById(_id).select(
        'name bio profilePic backgroundImg profileUrl'
      );
      return info;
    })
  );

  const updatedUser = {
    ...user.toObject(),
    microsites,
  };

  return res.status(200).send({
    message: 'success',
    data: updatedUser,
  });
});

const getMicrositeByEns = catchAsync(async (req, res) => {
  const { ens } = req.params;
  const microsite = await Microsite.find({ ens: ens })
    .sort({ updatedAt: -1 }) // Sorts the results by the updatedAt field in descending order
    .limit(1) // Limits the result to the most recent one
    .select('profileUrl web3enabled'); // Selects only the profileUrl and web3enabled fields from the result

  if (!microsite || microsite.length === 0) {
    return res.status(404).send({
      message: 'Microsite not found',
    });
  }

  return res.status(200).send({
    message: 'success',
    data: microsite[0],
  });
});

module.exports = {
  getMicrosite,
  isTokenHolder,
  getUserData,
  getMicrositeByEns,
};
