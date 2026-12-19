const { ethers, providers } = require('ethers');
const { decryptMessage } = require('../../../utils/string');
const ERC20_ABI = require('../../../utils/contractAbi');
const {
  ETHEREUM_MAINNET_URL,
  POLYGON_MAINNET_URL,
  BASE_MAINNET_URL,
} = require('../../../config');

const providerUrl = {
  1: ETHEREUM_MAINNET_URL,
  137: POLYGON_MAINNET_URL,
  8453: BASE_MAINNET_URL,
};

const checkTokenBalance = async (data) => {
  const { chainId, contractAddress, from, isNative } = data;

  const provider = new providers.JsonRpcProvider(providerUrl[chainId]);

  const nativeTokenBalance = await provider.getBalance(from);

  let balance;
  if (isNative) {
    balance = ethers.utils.formatEther(nativeTokenBalance);
  } else {
    const tokenContract = new ethers.Contract(
      contractAddress,
      ERC20_ABI,
      provider
    );

    const checkBalance = await tokenContract.balanceOf(from);
    balance = ethers.utils.formatUnits(
      checkBalance,
      await tokenContract.decimals()
    );
  }

  return balance;
};

const sendEvmToken = async (data) => {
  console.log('send evm');
  const { contractAddress, amount, to, from, chainId, privateKey, isNative } =
    data;

  const provider = new providers.JsonRpcProvider(providerUrl[chainId]);
  const wallet = new ethers.Wallet(privateKey, provider);

  const balance = await checkTokenBalance(data);

  if (parseFloat(balance) < parseFloat(amount)) {
    throw new Error('Insufficient balance');
  }

  const feeData = await provider.getFeeData();
  const increasedMaxFeePerGas = feeData.maxFeePerGas.mul(2);
  let gasLimit;
  let value = '0';
  let tokenContract;

  if (isNative) {
    gasLimit = 21000;
    value = ethers.utils.parseEther(amount);
  } else {
    gasLimit = 100000;
    tokenContract = new ethers.Contract(contractAddress, ERC20_ABI, provider);
  }

  const gasCost = increasedMaxFeePerGas.mul(2);
  const nativeTokenBalance = await provider.getBalance(from);

  if (nativeTokenBalance.lt(gasCost.add(value))) {
    throw new Error('Insufficient balance to cover gas fees');
  }

  const nonce = await provider.getTransactionCount(wallet.getAddress());

  try {
    let txResponse;
    if (isNative) {
      const tx = {
        from,
        to,
        data: '0x',
        value,
        gasLimit,
        gasPrice: increasedMaxFeePerGas.toNumber() * 10,
      };
      txResponse = await wallet.sendTransaction(tx);
    } else {
      const walletSigner = tokenContract.connect(wallet);
      const amountInWei = ethers.utils.parseUnits(
        amount,
        await tokenContract.decimals()
      );
      const tx = await walletSigner.transfer(to, amountInWei, {
        nonce,
        gasLimit,
        gasPrice: increasedMaxFeePerGas.toNumber() * 10,
      });
      txResponse = tx;
    }

    return txResponse;
  } catch (error) {
    console.log('🚀 ~ sendEvmToken ~ error:', error);
    if (error.code === 'INSUFFICIENT_FUNDS') {
      throw new Error('Insufficient funds to cover gas fees');
    }
    throw error;
  }
};

const redeemEvmToken = async ({
  privateKey,
  mintAddress,
  mintLimit,
  amount,
  network,
  tokenType,
  decimals,
}) => {
  const chainId = {
    ethereum: 1,
    polygon: 137,
    base: 8453,
  }[network];

  console.log('tokeyType', tokenType);

  const redeemTokenType = {
    native: 0,
    erc20: 1,
    erc721: 2,
    erc1155: 3,
  }[tokenType];
  console.log('🚀 ~ redeemTokenType:', redeemTokenType);

  const ethPrivateKey = await decryptMessage(privateKey);
  const { createRedeemLink } = await import('./peanut.mjs');
  const redeem = await createRedeemLink(
    ethPrivateKey,
    chainId,
    redeemTokenType,
    mintAddress,
    mintLimit,
    amount,
    decimals
  );

  return redeem;
};

const isClaimed = async (link) => {
  const { checkIsClaimed } = await import('./peanut.mjs');
  return await checkIsClaimed(link);
};

module.exports = {
  checkTokenBalance,
  sendEvmToken,
  redeemEvmToken,
  isClaimed,
};
