const axios = require('axios');
const fs = require('fs');
const { ethers, providers } = require('ethers');
const { getDataFromRedis, setDataInRedis } = require('../../../utils/redis');
const { getAllTokenDataFromCoinRanking } = require('./coinranking');

const {
  ETHEREUM_MAINNET_URL,
  POLYGON_MAINNET_URL,
  BASE_MAINNET_URL,
} = require('../../../config');

const providerUrl = {
  1: ETHEREUM_MAINNET_URL,
  137: POLYGON_MAINNET_URL,
  8453: BASE_MAINNET_URL,
};

const network = {
  1: 'ethereum',
  137: 'polygon',
  8453: 'base',
};

const nativeTokensMetadata = {
  1: {
    name: 'Ethereum',
    symbol: 'ETH',
    decimals: 18,
    color: '#000000',
  },
  137: {
    name: 'Polygon',
    symbol: 'MATIC',
    decimals: 18,
    color: '#8247E5',
  },
  8453: {
    name: 'Base',
    symbol: 'ETH',
    decimals: 18,
    color: '#2249f5',
  },
};

const getEvmTokens = async (chainId, address, iconBaseUrl) => {
  if (!address) return [];

  try {
    const provider = new providers.JsonRpcProvider(providerUrl[chainId]);

    const balance = await provider.getBalance(address);
    const formatBalance = ethers.utils.formatEther(balance);

    const nativeToken = {
      contractAddress: null,
      balance: parseFloat(formatBalance).toFixed(5),
      metadata: {
        ...nativeTokensMetadata[chainId],
        logo: `${iconBaseUrl}${nativeTokensMetadata[chainId].symbol}.png`,
      },
      network: network[chainId],
      tokenType: 'native',
    };

    const data = JSON.stringify({
      jsonrpc: '2.0',
      method: 'alchemy_getTokenBalances',
      headers: {
        'Content-Type': 'application/json',
      },
      params: [address],
      id: 42,
    });

    const options = {
      method: 'POST',
      url: providerUrl[chainId],
      data,
    };

    const response = await axios.request(options);
    const { result } = response.data;

    const tokens = result.tokenBalances.map(async (token) => {
      const metadata = await tokenMetadata(chainId, token.contractAddress);

      let balance = token.tokenBalance;
      if (metadata.decimals) {
        balance = balance / 10 ** metadata.decimals;
      }

      let { logo } = metadata;

      if (
        fs.existsSync(
          `./public/crypto-icons/${metadata.symbol.toUpperCase()}.png`
        )
      ) {
        logo = `${iconBaseUrl}${metadata.symbol.toUpperCase()}.png`;
      }

      return {
        contractAddress: token.contractAddress,
        balance: parseFloat(balance).toFixed(5),
        metadata: {
          ...metadata,
          logo,
        },
        network: network[chainId],
        tokenType: 'erc20',
      };
    });

    const tokenData = await Promise.all(tokens);

    const tokenInfos = await getAllTokenDataFromCoinRanking([
      nativeToken,
      ...tokenData,
    ]);

    return tokenInfos;
  } catch (error) {
    console.error('Error fetching token balances', error);
    return [];
  }
};

const tokenMetadata = async (chainId, contractAddress) => {
  if (!contractAddress) return {};
  const key = `tokenMetadata:${chainId}:${contractAddress}`;
  const cachedData = await getDataFromRedis(key);
  if (cachedData) {
    return JSON.parse(cachedData);
  }

  console.log('Fetching token metadata from alchemy');

  try {
    const data = JSON.stringify({
      jsonrpc: '2.0',
      method: 'alchemy_getTokenMetadata',
      headers: {
        'Content-Type': 'application/json',
      },
      params: [contractAddress],
      id: 1,
    });

    const options = {
      method: 'POST',
      url: providerUrl[chainId],
      data,
    };

    const response = await axios(options);
    const { result } = response.data;

    if (result) {
      await setDataInRedis(key, result);
    }

    return result;
  } catch (error) {
    console.error('Error fetching token metadata', error);
    return {};
  }
};

const getAllTokensOwnedByAnAddress = async (address) => {
  if (!address) return [];

  try {
    // Array of chain IDs we want to query
    const chainIds = [137]; // Ethereum, Polygon, Base
    let allTokens = [];

    // Fetch tokens from each chain
    for (const chainId of chainIds) {
      const provider = new providers.JsonRpcProvider(providerUrl[chainId]);

      // Get native token balance
      const balance = await provider.getBalance(address);
      const formatBalance = ethers.utils.formatEther(balance);

      const nativeToken = {
        symbol: nativeTokensMetadata[chainId].symbol,
        balance: parseFloat(formatBalance).toFixed(5),
        chainId,
        network: network[chainId],
        type: 'native',
      };

      // Get ERC20 tokens
      const data = JSON.stringify({
        jsonrpc: '2.0',
        method: 'alchemy_getTokenBalances',
        headers: {
          'Content-Type': 'application/json',
        },
        params: [address],
        id: 42,
      });

      const options = {
        method: 'POST',
        url: providerUrl[chainId],
        data,
      };

      const response = await axios.request(options);
      const { result } = response.data;

      const tokens = await Promise.all(
        result.tokenBalances.map(async (token) => {
          const metadata = await tokenMetadata(chainId, token.contractAddress);
          if (metadata.decimals && metadata.logo) {
            let balance = token.tokenBalance;
            if (metadata.decimals) {
              balance = balance / 10 ** metadata.decimals;
            }

            return {
              symbol: metadata.symbol,
              balance: parseFloat(balance).toFixed(5),
              chainId,
              network: network[chainId],
              contractAddress: token.contractAddress,
              type: 'erc20',
            };
          }
        })
      );

      // Add tokens from this chain to our collection
      allTokens = [...allTokens, nativeToken, ...tokens].filter(Boolean);
    }
    // Filter out zero balances and return
    return allTokens.filter((token) => parseFloat(token.balance) > 0);
  } catch (error) {
    console.error('Error fetching token balances:', error);
    return [];
  }
};

module.exports = {
  getEvmTokens,
  getAllTokensOwnedByAnAddress,
};
