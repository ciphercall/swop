const axios = require('axios');
const { setDataInRedisWithDuration } = require('../../utils/redis');

const {
  SOLSCAN_API_KEY,
  COIN_RANKING_API_KEY,
  HELIUS_API_KEY,
} = require('../../config');

const makeApiRequest = async (options) => {
  try {
    const response = await axios(options);
    return response.data;
  } catch (error) {
    console.error(`API request failed: ${error.message}`);
    return null;
  }
};

const solanaTokens = async (address) => {
  const options = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      token: SOLSCAN_API_KEY,
    },
    url: `https://pro-api.solscan.io/v1.0/account/tokens?account=${address}`,
  };

  const data = await makeApiRequest(options);
  return data || [];
};

const solTransactions = async (address) => {
  const options = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      token: SOLSCAN_API_KEY,
    },
    url: `https://pro-api.solscan.io/v1.0/account/transactions?account=${address}&limit=50`,
  };

  const data = await makeApiRequest(options);
  return data || [];
};

const splTransactions = async (address) => {
  const options = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      token: SOLSCAN_API_KEY,
    },
    url: `https://pro-api.solscan.io/v1.0/account/splTransfers?account=${address}`,
  };

  const data = await makeApiRequest(options);
  return data?.data || [];
};

const solanaTokenMetaData = async (tokenAddress) => {
  const options = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      token: SOLSCAN_API_KEY,
    },
    url: `https://pro-api.solscan.io/v1.0/token/meta?tokenAddress=${tokenAddress}`,
  };

  const data = await makeApiRequest(options);
  return data || {};
};

const fetchCoinDataAndCache = async () => {
  const options = {
    method: 'GET',
    headers: {
      'x-access-token': COIN_RANKING_API_KEY,
    },
    url: 'https://api.coinranking.com/v2/coins?timePeriod=3h',
  };
  const data = await makeApiRequest(options);
  if (data) {
    const { coins } = data.data;
    await setDataInRedisWithDuration('coinData', 300, JSON.stringify(coins));
    return coins;
  }

  return [];
};

const splTransactionsHelium = async (address) => {
  const options = {
    method: 'GET',
    url: `https://api.helius.xyz/v0/addresses/${address}/transactions?api-key=${HELIUS_API_KEY}`,
  };

  const data = await makeApiRequest(options);
  return data || [];
};

const solTxDetails = async (signature) => {
  const options = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      token: SOLSCAN_API_KEY,
    },
    url: `https://pro-api.solscan.io/v1.0/transaction/${signature}`,
  };

  const data = await makeApiRequest(options);
  return data || {};
};

module.exports = {
  solanaTokens,
  solanaTokenMetaData,
  solTransactions,
  splTransactions,
  fetchCoinDataAndCache,
  splTransactionsHelium,
  solTxDetails,
};
