const { calculateGasFee, formatGasFeeInEther } = require('./gasFeeCalculator');
const { ethereum } = require('../../../utils/provider');

// Get gas fee for Ethereum
const etherGasFee = async (tokenType) => {
  try {
    const gasLimit = tokenType === 'native' ? 21000 : 65000;
    const gasPriceInfo = await ethereum.getFeeData();
    const {
      lastBaseFeePerGasWei,
      maxFeePerGasWei,
      maxPriorityFeePerGasWei,
      gasPriceWei,
    } = calculateGasFee(gasPriceInfo, gasLimit);

    const normalGasFeeInEther = formatGasFeeInEther(lastBaseFeePerGasWei);
    const fastGasFeeInEther = formatGasFeeInEther(gasPriceWei);
    const maxGasFeeInEther = formatGasFeeInEther(maxFeePerGasWei);
    const maxPriorityFeeInEther = formatGasFeeInEther(maxPriorityFeePerGasWei);

    return Number(maxGasFeeInEther).toFixed(4);
  } catch (error) {
    return 0;
  }
};

module.exports = {
  etherGasFee,
};
