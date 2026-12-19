const { NFTStorage, File } = require('nft.storage');
const { NFT_STORAGE_API_KEY } = require('../config');
const uploadToNFTStorage = async (fileBuffer, fileName, fileType) => {
  try {
    const client = new NFTStorage({
      token: NFT_STORAGE_API_KEY,
    });
    const file = new File([fileBuffer], fileName, { type: fileType });
    const cid = await client.storeBlob(file);

    // Generate the new URL pattern including the file name with extension
    const fileUrl = `https://gateway.pinata.cloud/ipfs/${cid}`;
    return fileUrl; // Return the new URL
  } catch (error) {
    console.log('🚀 ~ uploadToNFTStorage ~ error:', error);
    return '';
  }
};

module.exports = {
  uploadToNFTStorage,
};
