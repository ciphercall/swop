const { providers } = require('ethers');
const { Connection } = require('@solana/web3.js');
require('dotenv').config();

const {
  ETHEREUM_MAINNET_URL,
  ETHEREUM_TESTNET_URL,
  POLYGON_MAINNET_URL,
  POLYGON_TESTNET_URL,
  SOLANA_MAINNET_URL,
  HELIUS_API_KEY,
  BASE_MAINNET_URL,
} = require('../config');

const goerli = new providers.JsonRpcProvider(ETHEREUM_TESTNET_URL);

const ethereum = new providers.JsonRpcProvider(ETHEREUM_MAINNET_URL);

const polygon = new providers.JsonRpcProvider(POLYGON_MAINNET_URL);

const mumbai = new providers.JsonRpcProvider(POLYGON_TESTNET_URL);

const solana = new Connection(SOLANA_MAINNET_URL);

const base = new providers.JsonRpcProvider(BASE_MAINNET_URL);

const heliusURL = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

module.exports = {
  goerli,
  ethereum,
  polygon,
  mumbai,
  solana,
  heliusURL,
  base,
};
