const catchAsync = require('../../utils/catchAsync');
const { setDataInRedis } = require('../../utils/redis');
const { getEvmTokens, getSplTokens } = require('../../helper/wallet/token');
const {
  sendEvmToken,
  redeemEvmToken,
  sendSolanaToken,
  redeemSolanaToken,
} = require('../../helper/wallet/transfer');
const { decryptMessage } = require('../../utils/string');
const {
  getAllTokensOwnedByAnAddress,
} = require('../../helper/wallet/token/evm');
const {
  getAllSPLTokensOwnedByAnAddress,
} = require('../../helper/wallet/token/solana');
const WalletBalance = require('../../models/WalletBalance');
//TODO:: Testing ⚠️
const tokenList = catchAsync(async (req, res) => {
  const { ethAddress, solanaAddress, btcAddress } = req.body;
  if (!ethAddress && !solanaAddress && !btcAddress) {
    return res.status(400).send({
      message: 'Invalid request',
      result: [],
      tokenPrices: [],
    });
  }

  const ICON_BASE_URL = `${req.protocol}://${req.get(
    'host'
  )}/public/crypto-icons/`;

  const [ethToken, polygonToken, baseToken, solanaToken] = await Promise.all([
    getEvmTokens(1, ethAddress, ICON_BASE_URL),
    getEvmTokens(137, ethAddress, ICON_BASE_URL),
    getEvmTokens(8453, ethAddress, ICON_BASE_URL),
    getSplTokens(solanaAddress, ICON_BASE_URL),
  ]);

  const result = [...ethToken, ...polygonToken, ...baseToken, ...solanaToken];

  const tokenPrices = result.map((item) => {
    const key = item.data.symbol;
    const value = item.data.price;
    return {
      [key]: value,
    };
  });

  await setDataInRedis('tokenPrices', tokenPrices);

  return res.status(200).send({
    message: 'Success',
    result,
    tokenPrices,
  });
});
//TODO:: Testing ⚠️
const sendToken = catchAsync(async (req, res) => {
  const {
    contractAddress,
    tokenAmount,
    receiverAddress,
    ethAddress,
    solanaAddress,
    privateKey,
    solanaPrivateKey,
    decimals,
    tokenType,
    isRedeem,
    network,
  } = req.body;

  if (
    !privateKey ||
    !receiverAddress ||
    !solanaAddress ||
    !solanaPrivateKey ||
    !decimals ||
    !tokenType
  ) {
    console.log('🚀 ~ sendToken ~ req.body', req.body);
    return res.status(400).send({
      message: 'Invalid request',
      result: {},
    });
  }

  const chainId = {
    ethereum: 1,
    polygon: 137,
    base: 8453,
    solana: 'solana',
  }[network];
  const ethPrivateKey = await decryptMessage(privateKey);
  const solPrivateKey = await decryptMessage(solanaPrivateKey);

  const txData = {
    chainId,
    contractAddress,
    privateKey: ethPrivateKey,
    amount: tokenAmount,
    to: receiverAddress,
    from: ethAddress,
    isNative: tokenType === 'native',
  };

  try {
    let result;
    if (isRedeem) {
      result =
        network === 'solana'
          ? await redeemSolanaToken({
              solAddress: solanaAddress,
              tokenAmount,
              solanaPrivateKey: solPrivateKey,
              receiverAddress,
              decimals,
              mint: contractAddress,
              message: '',
              isRedeem,
              tokenType,
            })
          : await redeemEvmToken(txData);
    } else {
      result =
        network === 'solana'
          ? await sendSolanaToken({
              solAddress: solanaAddress,
              tokenAmount,
              solanaPrivateKey: solPrivateKey,
              receiverAddress,
              decimals,
              mint: contractAddress,
              message: '',
              isRedeem,
              tokenType,
            })
          : await sendEvmToken(txData);
    }

    return res.status(200).send({
      message: 'Success',
      transaction_hash: result.hash,
    });
  } catch (error) {
    console.log('🚀 ~ sendToken ~ error', error);
    return res.status(400).send({
      message: error.message,
      result: {},
    });
  }
});
//TODO:: Testing ⚠️
const redeemToken = catchAsync(async (req, res) => {
  console.log('🚀 ~ redeemToken ~ req.body', req.body);
  if (!req.body.network) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid request',
    });
  }

  try {
    let result;

    if (req.body.network === 'solana') {
      result = await redeemSolanaToken(req.body);
    } else {
      result = await redeemEvmToken(req.body);
    }

    if (result) {
      return res.status(200).send({
        state: 'Success',
        data: result,
      });
    }

    return res.status(400).send({
      state: 'failed',
      message: 'Failed to redeem token',
      data: [],
    });
  } catch (error) {
    console.log('🚀 ~ redeemToken ~ error', error);
    return res.status(400).send({
      state: 'failed',
      message: error.message,
      data: [],
    });
  }
});

//!test purpose
const tokenTotalPrice = catchAsync(async (req, res) => {
  const { ethAddress, solanaAddress } = req.body;
  if (!ethAddress && !solanaAddress) {
    return res.status(400).send({
      message: 'Invalid request',
      result: [],
      tokenPrices: [],
      totalWalletValue: 0,
    });
  }

  const ICON_BASE_URL = `${req.protocol}://${req.get(
    'host'
  )}/public/crypto-icons/`;

  const [ethToken, polygonToken, baseToken, solanaToken] = await Promise.all([
    getEvmTokens(1, ethAddress, ICON_BASE_URL),
    getEvmTokens(137, ethAddress, ICON_BASE_URL),
    getEvmTokens(8453, ethAddress, ICON_BASE_URL),
    getSplTokens(solanaAddress, ICON_BASE_URL),
  ]);

  const result = [...ethToken, ...polygonToken, ...baseToken, ...solanaToken];

  // Calculate total wallet value
  const totalWalletValue = result.reduce((total, item) => {
    const balance = parseFloat(item.balance) || 0;
    const price = parseFloat(item.data.price) || 0;
    return total + balance * price;
  }, 0);

  return res.status(200).send({
    message: 'Success',
    timeStamp: Date.now(),
    totalWalletValue,
  });
});
const createWalletBalance = catchAsync(async (req, res) => {
  console.log('req.body for wallet', req.body);

  const { ethAddress, solanaAddress, userId } = req.body;
  if (!ethAddress && !solanaAddress && !userId) {
    return res.status(400).send({
      message: 'Invalid request',
      result: [],
      tokenPrices: [],
      totalWalletValue: 0,
    });
  }

  const ICON_BASE_URL = `${req.protocol}://${req.get(
    'host'
  )}/public/crypto-icons/`;

  const [ethToken, polygonToken, baseToken, solanaToken] = await Promise.all([
    getEvmTokens(1, ethAddress, ICON_BASE_URL),
    getEvmTokens(137, ethAddress, ICON_BASE_URL),
    getEvmTokens(8453, ethAddress, ICON_BASE_URL),
    getSplTokens(solanaAddress, ICON_BASE_URL),
  ]);

  const result = [...ethToken, ...polygonToken, ...baseToken, ...solanaToken];

  // Calculate total wallet value
  const totalWalletValue = result.reduce((total, item) => {
    const balance = parseFloat(item.balance) || 0;
    const price = parseFloat(item.data.price) || 0;
    return total + balance * price;
  }, 0);

  try {
    // Find existing wallet balance entry for the user
    let walletBalance = await WalletBalance.findOne({ userId });

    // Create new balance history entry
    const newBalanceEntry = { amount: totalWalletValue };

    if (walletBalance) {
      // If the document exists, update the balance history
      walletBalance.balanceHistory.push(newBalanceEntry);
      walletBalance.wallet.ethAddress =
        ethAddress || walletBalance.wallet.ethAddress;
      walletBalance.wallet.solAddress =
        solanaAddress || walletBalance.wallet.solAddress;
    } else {
      // If no document exists, create a new one
      walletBalance = new WalletBalance({
        userId,
        wallet: { ethAddress, solAddress: solanaAddress },
        balanceHistory: [newBalanceEntry],
      });
    }

    // Save the document (either updated or new)
    const response = await walletBalance.save();
    return res.status(200).send({
      message: 'Success',
      response,
    });
  } catch (error) {
    console.error('Error saving wallet balance:', error);
    throw error;
  }
});
const createLoginWalletBalance = catchAsync(async (req, res) => {
  const { ethAddress, solanaAddress, userId } = req.body;
  if (!ethAddress && !solanaAddress && !userId) {
    return res.status(400).send({
      message: 'Invalid request',
      result: [],
      tokenPrices: [],
      totalWalletValue: 0,
    });
  }

  const isAlreadyExist = await WalletBalance.findOne({
    userId,
  });

  console.log('is alerea exaist', isAlreadyExist);

  if (isAlreadyExist) {
    return res.status(200).send({
      message: 'User already exists',
      existingData: isAlreadyExist,
    });
  }

  console.log('is it called');

  const [tokens, splTokens] = await Promise.all([
    getAllTokensOwnedByAnAddress(ethAddress),
    getAllSPLTokensOwnedByAnAddress(solanaAddress),
  ]);

  const tokensStr = [...tokens, ...splTokens]
    .map((token) => `symbols=${token.symbol}`)
    .join('&');

  const url = `https://api.g.alchemy.com/prices/v1/tokens/by-symbol?${tokensStr}`;

  const headers = {
    Accept: 'application/json',
    Authorization: `Bearer ${process.env.ALCHEMY_BEARER_TOKEN}`,
  };

  let response;
  try {
    response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) throw new Error('Network response was not ok');
  } catch (error) {
    console.error('Fetch error:', error);
    return res.status(500).send({
      message: 'Error fetching token prices',
      error: error.message,
    });
  }

  const { data } = await response.json();

  const priceMap = data.reduce((acc, token) => {
    acc[token.symbol.toLowerCase()] = token.prices[0]?.value || 0;
    return acc;
  }, {});

  const result = [...tokens, ...splTokens].map((token) => ({
    symbol: token.symbol.toLowerCase(),
    balance: token.balance,
    price: priceMap[token.symbol.toLowerCase()] || 0,
  }));

  const totalTokensValue = result.reduce((total, item) => {
    const balance = parseFloat(item.balance) || 0;
    const price = parseFloat(item.price) || 0;
    return total + balance * price;
  }, 0);

  try {
    const newBalanceEntry = { amount: totalTokensValue };
    let walletBalance = new WalletBalance({
      userId,
      wallet: { ethAddress, solAddress: solanaAddress },
      balanceHistory: [newBalanceEntry],
    });
    // Save the document (either updated or new)
    const response = await walletBalance.save();
    return res.status(200).send({
      message: 'Success',
      response,
    });
  } catch (error) {
    console.error('Error saving wallet balance:', error);
    throw error;
  }
});
// const getBalance = catchAsync(async (req, res) => {
//   try {
//     const userId = req.params.userId;
//     const balanceData = WalletBalance.findOne({ userId: userId });
//     return res.status(200).send({
//       message: 'Success',
//       balanceData,
//     });
//   } catch (error) {
//     console.error('Error saving wallet balance:', error);
//     throw error;
//   }
// });

const getBalance = catchAsync(async (req, res) => {
  const userId = req.params.userId;

  // Use await to properly retrieve data
  const balanceData = await WalletBalance.findOne({ userId });

  return res.status(200).json({
    message: 'Success',
    balanceData,
  });
});

module.exports = {
  tokenList,
  sendToken,
  redeemToken,
  tokenTotalPrice,
  createWalletBalance,
  createLoginWalletBalance,
  getBalance,
};
