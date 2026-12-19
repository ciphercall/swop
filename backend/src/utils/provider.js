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

// A blank or placeholder RPC URL must never crash the API at require time:
// fall back to public endpoints (no third-party key required) when the
// configured value is not a valid http(s) URL.
const rpcUrl = (value, fallback) => {
  const raw = typeof value === 'string' ? value.trim() : '';
  return /^https?:\/\//i.test(raw) ? raw : fallback;
};

const goerli = new providers.JsonRpcProvider(
  rpcUrl(ETHEREUM_TESTNET_URL, 'https://ethereum-rpc.publicnode.com')
);

const ethereum = new providers.JsonRpcProvider(
  rpcUrl(ETHEREUM_MAINNET_URL, 'https://ethereum-rpc.publicnode.com')
);

const polygon = new providers.JsonRpcProvider(
  rpcUrl(POLYGON_MAINNET_URL, 'https://polygon-rpc.com')
);

const mumbai = new providers.JsonRpcProvider(
  rpcUrl(POLYGON_TESTNET_URL, 'https://polygon-rpc.com')
);

const solana = new Connection(
  rpcUrl(SOLANA_MAINNET_URL, 'https://api.mainnet-beta.solana.com')
);

const base = new providers.JsonRpcProvider(
  rpcUrl(BASE_MAINNET_URL, 'https://mainnet.base.org')
);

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
