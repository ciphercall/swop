const axios = require('axios');
const Moralis = require('moralis').default;
const {
  getDataFromRedis,
  setDataInRedis,
  setDataInRedisWithDuration,
} = require('../../utils/redis');

const {
  ETHEREUM_MAINNET_API_KEY,
  POLYGON_MAINNET_API_KEY,
} = require('../../config');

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
    return [];
  }
};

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
    return [];
  }
};

const getSolanaNFTs = async (address) => {
  // // Connect to the Solana cluster
  // const connection = new Connection(SOLANA_MAINNET_URL || '');
  // const metaplex = new Metaplex(connection);
  // const myNfts = await metaplex.nfts().findAllByOwner({
  //   owner: address,
  // });
  // console.log('🚀 ~ getSolanaNFTs ~ myNfts', myNfts);
  // return myNfts;
  try {
    const balance =
      (await Moralis.SolApi.account.getNFTs({ address })).result || [];
    const nftList = [];

    if (!balance.length) return nftList;

    const metadataPromises = balance.map((item) =>
      Moralis.SolApi.nft.getNFTMetadata({ address: item.mint })
    );

    const metadataResponses = await Promise.all(metadataPromises);

    await Promise.all(
      metadataResponses.map(async (response, index) => {
        if (response && response.result) {
          const config = {
            method: 'get',
            url: response.result.metaplex.metadataUri,
          };

          const responseURL = await axios(config);
          const result = responseURL.data;

          const nftObj = {
            balance: 1,
            contract: {
              address: balance[index].mint,
            },
            title: result.name,
            symbol: result.symbol,
            description: result.description,
            metadata: {
              name: result.name,
              image: result.image,
              description: result.description,
            },
            media: [{ thumbnail: result.image }],
            id: {
              tokenId: '0x00',
              tokenMetadata: {
                tokenType: 'solana',
              },
            },
            network: 'solana',
          };

          nftList.push(nftObj);
        }
      })
    );

    return nftList;
  } catch (error) {
    console.log('🚀 ~ getSolanaNFTs ~ error:', error);
    return [];
  }
};

const getSolNftMetaData = async (mint) => {
  // check if metadata is already in redis
  const redisKey = `solNftMetaData`;
  const redisData = await getDataFromRedis(redisKey);
  if (redisData) {
    const parsedData = JSON.parse(redisData);
    if (parsedData[mint]) {
      return parsedData[mint];
    }
  }

  const metadata = await Moralis.SolApi.nft.getNFTMetadata({ address: mint });

  if (metadata && metadata.result) {
    await setDataInRedis(redisKey, JSON.stringify({ [mint]: metadata.result }));
    return metadata.result;
  }
  return metadata;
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
  getEthereumNFTs,
  getPolygonNFTs,
  getSolanaNFTs,
  getSolNftMetaData,
  getNFTCollection,
};
