const { etherGasFee } = require('./ethereumGas');
const { polygonGasFee } = require('./polygonGas');
const { solanaGasFee } = require('./solanaGas');
const { getGasFee } = require('./gasFeeService');

module.exports = { etherGasFee, polygonGasFee, solanaGasFee, getGasFee };
