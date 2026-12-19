const { etherGasFee } = require('./ethereumGas');
const { polygonGasFee } = require('./polygonGas');

// Get gas fee based on network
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
  getGasFee,
};
