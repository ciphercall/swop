const axios = require('axios');

// Transform the NFT data to a common format
const transformNFT = (originalNFT, network) => ({
  balance: originalNFT.balance,
  contract: {
    address: originalNFT.contract.address,
  },
  title: originalNFT.name,
  symbol: originalNFT.contract.symbol,
  description: originalNFT.description,
  metadata: {
    name: originalNFT.name,
    image: originalNFT?.image?.cachedUrl,
    description: originalNFT.description,
  },
  media: [{ thumbnail: originalNFT?.image?.cachedUrl }],
  id: {
    tokenId: originalNFT.tokenId,
    tokenMetadata: {
      tokenType: originalNFT.tokenType,
    },
  },
  collection: originalNFT.contract.openSeaMetadata,
  isSpam: originalNFT.contract.isSpam,
  network,
});

const getNFTs = async (network, apiKey, address) => {
  try {
    const url = `https://${network}.g.alchemy.com/nft/v3/${apiKey}/getNFTsForOwner/?owner=${address}&withMetadata=true&pageSize=100`;

    const options = { method: 'GET', headers: { accept: 'application/json' } };
    const { data } = await axios.get(url, options);
    return data.ownedNfts || [];
  } catch (error) {
    console.log('🚀 ~ getNFTs ~ error:', error);
    return [];
  }
};

const getNFTCollection = async (nfts) => {
  const nftsCollection = nfts.reduce((acc, nft) => {
    if (nft.collection && nft.collection.collectionName) {
      const collectionNft = acc.find(
        (item) =>
          item.collection.collectionName === nft.collection.collectionName
      );
      if (collectionNft) {
        collectionNft.nfts.push(nft);
      } else {
        acc.push({
          collection: nft.collection,
          nfts: [nft],
        });
      }
    }
    return acc;
  }, []);

  const result = nftsCollection.map((item) => {
    const nftsArr = item.nfts.map((nft) => {
      const { collection, ...rest } = nft;
      return rest;
    });

    return {
      collection: item.collection,
      nfts: nftsArr,
    };
  });

  return result;
};

module.exports = {
  transformNFT,
  getNFTs,
  getNFTCollection,
};
