const ethjsUnit = require('ethjs-unit');

// Convert hex value to number
const hexToNumber = (hex) => Number(hex._hex);

// Calculate gas fee details
const calculateGasFee = (gasPriceInfo, gasLimit) => {
  const lastBaseFeePerGasWei = gasPriceInfo.lastBaseFeePerGas
    ? hexToNumber(gasPriceInfo.lastBaseFeePerGas) * gasLimit
    : 0;

  const maxFeePerGasWei = gasPriceInfo.maxFeePerGas
    ? hexToNumber(gasPriceInfo.maxFeePerGas) * gasLimit
    : 0;

  const maxPriorityFeePerGasWei = gasPriceInfo.maxPriorityFeePerGas
    ? hexToNumber(gasPriceInfo.maxPriorityFeePerGas)
    : 0;

  const gasPriceWei = gasPriceInfo.gasPrice
    ? hexToNumber(gasPriceInfo.gasPrice) * gasLimit
    : 0;

  return {
    lastBaseFeePerGasWei,
    maxFeePerGasWei,
    maxPriorityFeePerGasWei,
    gasPriceWei,
  };
};

// Convert Wei to Ether and format to string
const formatGasFeeInEther = (weiValue) =>
  ethjsUnit.fromWei(weiValue, 'ether').toString();

module.exports = {
  calculateGasFee,
  formatGasFeeInEther,
};
