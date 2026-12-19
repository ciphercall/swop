const catchAsync = require('../../../utils/catchAsync');

const { getEnsDataByAddress } = require('../../../helper/microsite/ens');

const { getMicrositeByEns } = require('../../../helper/wallet/microsite');

const { redeem } = require('../../../helper/wallet/token/solana');
const {
  getRdeemptionPool,
  checkUserRedemption,
  recordRedeemption,
  checkPoolRedemption,
  createPool,
  deleteRedeemLink,
  redeemptionPools,
} = require('../../../utils/pgDb');
const {
  createWalletForTokenHolding,
} = require('../../../helper/wallet/transfer/solana');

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
            ensData: ensData?.ensData,
          };
          return data;
        }
      }
      return null;
    });

    microstesChat = await Promise.all(micrositePromises);
    console.log('🚀 ~ getPeerData ~ microstesChat:', microstesChat);
  }

  return res.status(200).send({
    state: 'success',
    data: microstesChat.filter(Boolean), // Filter out null values
  });
});

const redeemToken = catchAsync(async (req, res) => {
  const { userWallet, poolId } = req.body;

  const pool = await getRdeemptionPool(poolId);
  console.log('🚀 ~ redeemToken ~ pool:', pool);

  // check user's previous redemptions
  const userRedeemed = await checkUserRedemption(poolId, userWallet);
  console.log('🚀 ~ redeemToken ~ userRedeemed:', userRedeemed);

  if (userRedeemed >= pool.tokens_per_wallet) {
    return res.status(400).send({
      state: 'failed',
      message: 'Maximum redeemption limit reached for this wallet',
    });
  }

  // Calculate remaining allowed amount for this wallet

  const remainingForWallet = pool.tokens_per_wallet - userRedeemed;

  const amountToRedeem = Math.min(remainingForWallet, pool.tokens_per_wallet);

  const txId = await redeem({
    userWallet,
    amount: amountToRedeem,
    privateKey: pool.temp_account_private_key,
    tokenMint: pool.tokenMint,
  });

  await recordRedeemption(
    poolId,
    pool.max_wallets,
    pool.tokens_per_wallet,
    userWallet
  );

  return res.status(200).send({
    state: 'success',
    data: txId,
  });
});

const getRedeemTokenFromPool = catchAsync(async (req, res) => {
  const { poolId } = req.params;
  try {
    const pool = await getRdeemptionPool(poolId);
    console.log('🚀 ~ getRedeemTokenFromPool ~ pool:', pool);
    const redeemption = await checkPoolRedemption(poolId);

    const safePool = {
      ...pool,
      temp_account_private_key: undefined,
    };

    return res.status(200).send({
      state: 'success',
      data: {
        pool: safePool,
        redeemed: redeemption,
      },
    });
  } catch (error) {
    return res.status(404).send({
      state: 'failed',
      message: error.message,
    });
  }
});

const createRedeemptionPool = catchAsync(async (req, res) => {
  const requiredParams = [
    'privyUserId',
    'totalAmount',
    'tokenName',
    'tokenSymbol',
    'tokenLogo',
    'tokenMint',
    'tokenDecimals',
    'tokensPerWallet',
    'maxWallets',
    'creator',
    'isNative',
  ];

  for (const param of requiredParams) {
    if (req.body[param] === undefined) {
      return res.status(400).send({
        state: 'failed',
        message: `Missing required parameter: ${param}`,
      });
    }
  }

  const { tempAddress, tempAccountPrivateKey, serializedTransaction } =
    await createWalletForTokenHolding(req.body);

  const poolId = await createPool({
    ...req.body,
    tempAccountPrivateKey,
  });

  return res.status(200).send({
    state: 'success',
    data: { poolId, tempAddress, serializedTransaction },
  });
});

const deleteRedeemFromPool = catchAsync(async (req, res) => {
  await deleteRedeemLink(req.body);
  return res.status(200).send({
    state: 'success',
    message: 'Successfully delete the link from pool',
  });
});

const redeemPoolList = catchAsync(async (req, res) => {
  const { privyUserId } = req.params;

  const list = await redeemptionPools(privyUserId);
  return res.status(200).send({
    state: 'success',
    data: list,
  });
});

module.exports = {
  getPeerData,
  redeemToken,
  getRedeemTokenFromPool,
  createRedeemptionPool,
  deleteRedeemFromPool,
  redeemPoolList,
};
