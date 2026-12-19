import { Wallet } from 'ethers';
import {
  createLinks,
  getDefaultProvider,
  getLinkDetails,
} from '@squirrel-labs/peanut-sdk';

async function createRedeemLink(
  privateKey,
  chainId,
  tokenType,
  tokenAddress,
  numberOfLinks,
  tokenAmount,
  tokenDecimals
) {
  const provider = await getDefaultProvider(chainId);
  const wallet = new Wallet(privateKey, provider);

  const linkDetails = {
    chainId,
    tokenAmount,
    tokenType, // 0 for ether, 1 for erc20, 2 for erc721, 3 for erc1155
    tokenDecimals,
    tokenAddress,
  };

  const createdLinks = await createLinks({
    structSigner: {
      signer: wallet,
    },
    linkDetails,
    numberOfLinks,
  });

  return createdLinks.map((link) => {
    return { ...link, isClaimed: false };
  });
}

async function checkIsClaimed(link) {
  // Connect to the network
  const details = await getLinkDetails({
    link,
  });
  return details;
}

export { createRedeemLink, checkIsClaimed };
