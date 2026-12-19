const axios = require('axios');
const { PublicKey, Connection } = require('@solana/web3.js');
const {
  getDataFromRedis,
  setDataInRedisWithDuration,
} = require('../../utils/redis');

const { HELIUS_API_KEY, SOLANA_MAINNET_URL } = require('../../config');

const splTokenMetaDataHelius = async (mint) => {
  try {
    const cacheData = await getDataFromRedis(`splTokenMetaData`);
    const tokenInfoInRedis = cacheData ? JSON.parse(cacheData) : {};

    if (tokenInfoInRedis[mint]) {
      return tokenInfoInRedis[mint];
    }

    const response = await axios.post(
      `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`,
      {
        jsonrpc: '2.0',
        method: 'getAsset',
        id: 'my-id',
        params: {
          id: mint,
        },
      }
    );

    const newTokenData = response.data.result;

    tokenInfoInRedis[mint] = newTokenData;

    await setDataInRedisWithDuration(
      `splTokenMetaData`,
      600,
      JSON.stringify(tokenInfoInRedis)
    );

    return newTokenData;
  } catch (error) {
    // Log the error or handle it as needed
    console.error(error);
    return null;
  }
};

const splTokenFromHelius = async (address) => {
  try {
    const publickey = new PublicKey(address);
    const connection = new Connection(SOLANA_MAINNET_URL, 'confirmed');

    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
      publickey,
      {
        programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
      }
    );

    const tokenAccountDetails = tokenAccounts.value.map((item) => {
      const { info } = item.account.data.parsed;
      if (info.tokenAmount.decimals > 0) {
        return {
          mint: info.mint,
          amount: info.tokenAmount.amount,
        };
      }

      return null;
    });

    const filteredTokens = tokenAccountDetails.filter(Boolean);

    const tokens = await Promise.all(
      filteredTokens.map(async ({ mint, amount }) => {
        const tokenData = await splTokenMetaDataHelius(mint);
        if (tokenData) {
          const { token_info, content } = tokenData;
          return {
            contractAddress: mint,
            balance: amount / 10 ** token_info.decimals,
            metadata: {
              name: content.metadata.name,
              symbol: content.metadata.symbol,
              logo: content.links.image,
              decimals: token_info.decimals,
            },
          };
        }
      })
    );

    return tokens;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      // Handle Axios-specific errors
      console.error('Axios error:', error.message);
      console.error('Status code:', error.response?.status);
    } else {
      // Handle general errors
      console.error('Error:', error);
    }
    return [];
  }
};

module.exports = {
  splTokenFromHelius,
};
