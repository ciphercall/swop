const { default: Moralis } = require('moralis');
const { SolNetwork } = require('@moralisweb3/common-sol-utils');

const moralisConnect = async () => {
  await Moralis.start({
    apiKey: process.env.MORALIS_API_KEY,
    defaultSolNetwork: SolNetwork.MAINNET,
  });
};

module.exports = moralisConnect;
