const { calculateGasFee } = require('./gasFeeCalculator');
const { polygon } = require('../../../utils/provider');

// Get gas fee for Polygon
const polygonGasFee = async (tokenType) => {
  try {
    const gasLimit = tokenType === 'native' ? 21000 : 65000;
    const gasPriceInfo = await polygon.getFeeData();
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

module.exports = {
  polygonGasFee,
};
