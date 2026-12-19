const axios = require('axios');
const Moralis = require('moralis').default;
const { createUmi } = require('@metaplex-foundation/umi-bundle-defaults');
const { publicKey } = require('@metaplex-foundation/umi');
const { dasApi } = require('@metaplex-foundation/digital-asset-standard-api');
const {
  getDataFromRedis,
  setDataInRedis,
  setDataInRedisWithDuration,
} = require('../../../utils/redis');
const { HELIUS_API_KEY } = require('../../../config');

// Fetch Solana NFTs using Moralis API
const getSolanaNFTs = async (address) => {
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
    console.error('Error fetching Solana NFTs:', error);
    return [];
  }
};

// Fetch Solana NFTs using Metaplex API
const getSolanaMetaplexNfts = async (address) => {
  try {
    const redisKey = `solNftDataOf${address}`;
    const redisData = await getDataFromRedis(redisKey);
    if (redisData) {
      const parsedData = JSON.parse(redisData);
      return parsedData;
    }

    const umi = createUmi(
      `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`
    ).use(dasApi());
    const owner = publicKey(address);

    const assets = await umi.rpc.getAssetsByOwner({
      owner,
      limit: 25,
    });

    const nfts = assets.items.reduce((acc, asset) => {
      const obj = {
        balance: 1,
        contract: {
          address: asset.id,
        },
        title: asset.content.metadata.name,
        symbol: asset.content.metadata.symbol,
        description: asset.content.metadata.description,
        metadata: {
          name: asset.content.metadata.name,
          image: asset.content.links.image,
          description: asset.content.metadata.description,
        },
        media: [{ thumbnail: asset.content.links.image }],
        id: {
          tokenId: '0x00',
          tokenMetadata: {
            tokenType: 'solana',
          },
        },
        network: 'solana',
      };
      if (asset.content.metadata.description) {
        if (!acc) {
          acc.push(obj);
        } else if (!acc.find((nft) => nft.assetId === asset.id)) {
          acc.push(obj);
        }
      }
      return acc;
    }, []);

    await setDataInRedisWithDuration(redisKey, 120, JSON.stringify(nfts));
    return nfts;
  } catch (error) {
    console.error('Error fetching Solana Metaplex NFTs:', error);
    return [];
  }
};

// Get Solana NFT metadata
const getSolNftMetaData = async (mint) => {
  try {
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
      await setDataInRedis(
        redisKey,
        JSON.stringify({ [mint]: metadata.result })
      );
      return metadata.result;
    }
    return metadata;
  } catch (error) {
    console.error('Error fetching Solana NFT metadata:', error);
    return null;
  }
};

module.exports = {
  getSolanaNFTs,
  getSolanaMetaplexNfts,
  getSolNftMetaData,
};
