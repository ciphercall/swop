const axios = require('axios');
const Moralis = require('moralis').default;
const { Connection, clusterApiUrl, Keypair } = require('@solana/web3.js');
const { publicKey } = require('@metaplex-foundation/umi');
const {
  Metaplex,
  keypairIdentity,
  bundlrStorage,
} = require('@metaplex-foundation/js');
const { decryptMessage } = require('../../utils/string');
const { createUmi } = require('@metaplex-foundation/umi-bundle-defaults');
const { dasApi } = require('@metaplex-foundation/digital-asset-standard-api');
const moralisConnect = require('../../utils/moralisConnect');
const {
  getDataFromRedis,
  setDataInRedis,
  setDataInRedisWithDuration,
} = require('../../utils/redis');

const {
  ETHEREUM_MAINNET_URL,
  POLYGON_MAINNET_URL,
  HELIUS_API_KEY,
} = require('../../config');

moralisConnect();

const transformNFT = (originalNFT, network) => ({
  balance: originalNFT.balance,
  contract: originalNFT.contract,
  title: originalNFT.title,
  description: originalNFT.description,
  metadata: {
    name: originalNFT.metadata.name,
    image: originalNFT.metadata.image,
    description: originalNFT.metadata.description,
  },
  media: [
    {
      thumbnail: originalNFT.media[0].thumbnail,
    },
  ],
  id: {
    tokenId: originalNFT.id.tokenId,
    tokenMetadata: {
      tokenType: originalNFT.id.tokenMetadata.tokenType,
    },
  },
  network,
});

const getNFTs = async (chainUrl, address) => {
  try {
    const url = `${chainUrl}/getNFTs/?owner=${address}`;
    const { data } = await axios.get(url);
    return data.ownedNfts || [];
  } catch (error) {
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

    const nftData = await getNFTs(ETHEREUM_MAINNET_URL || '', address);

    await setDataInRedisWithDuration(redisKey, 120, JSON.stringify(nftData));
    return nftData.map((nft) => transformNFT(nft, 'ethereum'));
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

    const nftData = await getNFTs(POLYGON_MAINNET_URL || '', address);

    await setDataInRedisWithDuration(redisKey, 120, JSON.stringify(nftData));
    return nftData.map((nft) => transformNFT(nft, 'polygon'));
  } catch (error) {
    return [];
  }
};

const mintNFTOnSolana = async (
  privateKey,
  mintName,
  symbol,
  description,
  imageUrl
) => {
  try {
    // Decrypt the private key
    const privateKeyDecrypt = await decryptMessage(privateKey);
    const privateKeyArray = JSON.parse(privateKeyDecrypt);
    const decryptedPrivateKey = Uint8Array.from(privateKeyArray);

    // Setup connection and Metaplex
    const connection = new Connection(clusterApiUrl('mainnet-beta'));
    const wallet = Keypair.fromSecretKey(decryptedPrivateKey);
    const metaplex = Metaplex.make(connection)
      .use(keypairIdentity(wallet))
      .use(bundlrStorage());

    // Create the NFT
    const { nft } = await metaplex.nfts().create({
      uri: imageUrl,
      name: mintName,
      symbol,
      sellerFeeBasisPoints: 500, // 5% royalty
      creators: [
        {
          address: wallet.publicKey.toBase58(),
          verified: true,
          share: 100,
        },
      ],
      description,
    });

    return nft;
  } catch (error) {
    console.error('Error minting NFT on Solana:', error);
    throw new Error('Failed to mint NFT on Solana');
  }
};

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
    console.log('🚀 ~ getSolanaNFTs ~ error:', error);
    return [];
  }
};

const getSolanaMetaplexNfts = async (address) => {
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

module.exports = {
  getEthereumNFTs,
  getPolygonNFTs,
  getSolanaNFTs,
  getSolNftMetaData,
  getSolanaMetaplexNfts,
  mintNFTOnSolana,
};
