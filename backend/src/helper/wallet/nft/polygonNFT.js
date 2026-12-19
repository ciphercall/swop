const { getNFTs, transformNFT } = require('../../../utils/nftUtils');
const {
  getDataFromRedis,
  setDataInRedisWithDuration,
} = require('../../../utils/redis');

const { POLYGON_MAINNET_API_KEY } = require('../../../config');

// Fetch Polygon NFTs
const getPolygonNFTs = async (address) => {
  try {
    const redisKey = `polygonNftDataOf${address}`;
    const redisData = await getDataFromRedis(redisKey);
    if (redisData) {
      const parsedData = JSON.parse(redisData);
      return parsedData.map((nft) => transformNFT(nft, 'polygon'));
    }

    const nftData = await getNFTs(
      'polygon-mainnet',
      POLYGON_MAINNET_API_KEY || '',
      address
    );

    await setDataInRedisWithDuration(redisKey, 120, JSON.stringify(nftData));
    const nfts = nftData.map((nft) => transformNFT(nft, 'polygon'));

    const filterNfts = nfts.filter((nft) => nft.title !== null);

    return filterNfts;
  } catch (error) {
    console.error('Error fetching Polygon NFTs:', error);
    return [];
  }
};

module.exports = {
  getPolygonNFTs,
};
