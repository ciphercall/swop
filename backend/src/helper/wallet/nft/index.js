const { getEthereumNFTs } = require('./ethereumNFT');
const { getPolygonNFTs } = require('./polygonNFT');
const {
  getSolanaNFTs,
  getSolanaMetaplexNfts,
  getSolNftMetaData,
} = require('./solanaNFT');

module.exports = {
  getEthereumNFTs,
  getPolygonNFTs,
  getSolanaNFTs,
  getSolanaMetaplexNfts,
  getSolNftMetaData,
};
