const ethjsUnit = require('ethjs-unit');
const { Connection } = require('@solana/web3.js');
const { ethereum, polygon, base, solana } = require('../../utils/provider');

const ethProvider = ethereum;
const polygonProvider = polygon;
const baseProvider = base;
const { SOLANA_MAINNET_URL } = require('../../config');

const calculateGasFee = (gasPriceInfo, gasLimit) => {
  const lastBaseFeePerGasWei = gasPriceInfo.lastBaseFeePerGas
    ? Number(gasPriceInfo.lastBaseFeePerGas._hex) * gasLimit
    : 0;

  const maxFeePerGasWei = gasPriceInfo.maxFeePerGas
    ? Number(gasPriceInfo.maxFeePerGas._hex) * gasLimit
    : 0;

  const maxPriorityFeePerGasWei = gasPriceInfo.maxPriorityFeePerGas
    ? Number(gasPriceInfo.maxPriorityFeePerGas._hex)
    : 0;

  const gasPriceWei = gasPriceInfo.gasPrice
    ? Number(gasPriceInfo.gasPrice._hex) * gasLimit
    : 0;

  return {
    lastBaseFeePerGasWei,
    maxFeePerGasWei,
    maxPriorityFeePerGasWei,
    gasPriceWei,
  };
};

const etherGasFee = async (tokenType) => {
  try {
    const gasLimit = tokenType === 'native' ? 21000 : 65000;
    const gasPriceInfo = await ethProvider.getFeeData();
    const {
      lastBaseFeePerGasWei,
      maxFeePerGasWei,
      maxPriorityFeePerGasWei,
      gasPriceWei,
    } = calculateGasFee(gasPriceInfo, gasLimit);

    const normalGasFeeInEther = ethjsUnit
      .fromWei(lastBaseFeePerGasWei, 'ether')
      .toString();
    const fastGasFeeInEther = ethjsUnit
      .fromWei(gasPriceWei, 'ether')
      .toString();
    const maxGasFeeInEther = ethjsUnit
      .fromWei(maxFeePerGasWei, 'ether')
      .toString();
    const maxPriorityFeeInEther = ethjsUnit
      .fromWei(maxPriorityFeePerGasWei, 'ether')
      .toString();

    return Number(maxGasFeeInEther).toFixed(4);
  } catch (error) {
    return 0;
  }
};

const polygonGasFee = async (tokenType) => {
  try {
    const gasLimit = tokenType === 'native' ? 21000 : 65000;
    const gasPriceInfo = await polygonProvider.getFeeData();
    const { lastBaseFeePerGasWei, gasPriceWei, maxFeePerGasWei } =
      calculateGasFee(gasPriceInfo, gasLimit);

    const normalGasFeeInMatic = (lastBaseFeePerGasWei / 10 ** 18).toFixed(4);
    const fastGasFeeInMatic = (gasPriceWei / 10 ** 18).toFixed(4);
    const urgentGasFeeInMatic = (maxFeePerGasWei / 10 ** 18).toFixed(4);

    return fastGasFeeInMatic;
  } catch (error) {
    return 0;
  }
};

const baseGasFee = async (tokenType) => {
  try {
    const gasLimit = tokenType === 'native' ? 21000 : 65000;

    const gasPriceInfo = await baseProvider.getFeeData();

    const { lastBaseFeePerGasWei, gasPriceWei, maxFeePerGasWei } =
      calculateGasFee(gasPriceInfo, gasLimit);

    const maxGasFeeInEther = ethjsUnit
      .fromWei(maxFeePerGasWei, 'ether')
      .toString();

    return Number(maxGasFeeInEther);
  } catch (error) {
    return 0;
  }
};

const solanaGasFee = async () => {
  try {
    const connection = new Connection(SOLANA_MAINNET_URL || '');
    const blockhash = await connection.getRecentBlockhash();
    const { lamportsPerSignature } = blockhash.feeCalculator;

    // Convert lamports to SOL
    const lamportsPerSol = 10 ** 9; // 1 SOL = 1,000,000,000 lamports
    const fee = lamportsPerSignature / lamportsPerSol;

    return Number(fee);
  } catch (error) {
    return 0;
  }
};

const getGasFee = async (network, tokenType) => {
  try {
    const gasFee =
      network === 'ethereum'
        ? await etherGasFee(tokenType)
        : await polygonGasFee(tokenType);

    return Number(gasFee);
  } catch (error) {
    return 0;
  }
};

module.exports = {
  etherGasFee,
  polygonGasFee,
  baseGasFee,
  solanaGasFee,
  getGasFee,
};
