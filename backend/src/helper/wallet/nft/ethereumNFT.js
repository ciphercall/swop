const { getNFTs, transformNFT } = require('../../../utils/nftUtils');
const {
  getDataFromRedis,
  setDataInRedisWithDuration,
} = require('../../../utils/redis');

const { ETHEREUM_MAINNET_API_KEY } = require('../../../config');

// Fetch Ethereum NFTs
const getEthereumNFTs = async (address) => {
  try {
    const redisKey = `ethNftDataOf${address}`;
    const redisData = await getDataFromRedis(redisKey);
    if (redisData) {
      const parsedData = JSON.parse(redisData);
      return parsedData.map((nft) => transformNFT(nft, 'ethereum'));
    }

    const nftData = await getNFTs(
      'eth-mainnet',
      ETHEREUM_MAINNET_API_KEY || '',
      address
    );
    await setDataInRedisWithDuration(redisKey, 120, JSON.stringify(nftData));
    const nfts = nftData.map((nft) => transformNFT(nft, 'ethereum'));

    const filterNfts = nfts.filter((nft) => nft.title !== null);
    return filterNfts;
  } catch (error) {
    console.error('Error fetching Ethereum NFTs:', error);
    return [];
  }
};

module.exports = {
  getEthereumNFTs,
};
