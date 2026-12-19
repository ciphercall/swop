require('dotenv').config();

// Runtime configuration. Every value that is not set in the environment falls
// back to a neutral placeholder: the placeholders are NOT credentials and every
// third-party integration that needs a real key simply fails at request time.
module.exports = {
  PORT: process.env.PORT || 3000,
  REDIS_URL: process.env.REDIS_URL || 'redis',
  REDIS_PORT: process.env.REDIS_PORT || 6379,
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || '',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/test',
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLOUDINARY_NAME: process.env.CLOUDINARY_NAME || 'test',
  CLOUDINARY_KEY: process.env.CLOUDINARY_KEY || '124',
  CLOUDINARY_SECRET: process.env.CLOUDINARY_SECRET || 'test',
  JWT_SECRET: process.env.JWT_SECRET || 'secret',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '90d',
  SEND_GRID_KEY: process.env.SEND_GRID_KEY || 'test',
  IOS_SHARED_SECRET: process.env.IOS_SHARED_SECRET || 'test',
  ETHEREUM_MAINNET_URL: process.env.ETHEREUM_MAINNET_URL || 'test',
  ETHEREUM_TESTNET_URL: process.env.ETHEREUM_TESTNET_URL || 'test',
  POLYGON_MAINNET_URL: process.env.POLYGON_MAINNET_URL || 'test',
  POLYGON_TESTNET_URL: process.env.POLYGON_TESTNET_URL || 'test',
  ETHERSCAN_API_KEY_TOKEN: process.env.ETHERSCAN_API_KEY_TOKEN || 'test',
  POLYGONSCAN_API_KEY_TOKEN: process.env.POLYGONSCAN_API_KEY_TOKEN || 'test',
  BASESCAN_API_KEY_TOKEN: process.env.BASESCAN_API_KEY_TOKEN || 'test',
  ETHEREUM_MAINNET_API_KEY: process.env.ETHEREUM_MAINNET_API_KEY || 'test',
  POLYGON_MAINNET_API_KEY: process.env.POLYGON_MAINNET_API_KEY || 'test',
  COIN_RANKING_API_KEY: process.env.COIN_RANKING_API_KEY || 'test',
  SOLANA_MAINNET_URL: process.env.SOLANA_MAINNET_URL || 'test',
  SOLSCAN_API_KEY: process.env.SOLSCAN_API_KEY || 'test',
  SHOPIFY_SHOP_NAME: process.env.SHOPIFY_SHOP_NAME || 'test',
  SHOPIFY_ACCESS_TOKEN: process.env.SHOPIFY_ACCESS_TOKEN || 'test',
  STRIPE_TEST_SECRET_KEY: process.env.STRIPE_TEST_SECRET_KEY || 'test',
  CROSSMINT_API_KEY: process.env.CROSSMINT_API_KEY_TEST || 'test',
  CROSSMINT_API_URL: process.env.CROSSMINT_API_URL_TEST || 'test',
  NFT_STORAGE_API_KEY: process.env.NFT_STORAGE_API_KEY || 'test',
  ENS_GATEWAY_URL:
    process.env.ENS_GATEWAY_URL ||
    'https://swop-id-ens-gateway.swop.workers.dev',
  HELIUS_API_KEY: process.env.HELIUS_API_KEY || 'test',
  TIPLINK_API_KEY: process.env.TIPLINK_API_KEY || 'test',
  INFURA_PROJECT_ID: process.env.INFURA_PROJECT_ID || 'test',
  ENS_DOMAIN: process.env.ENS_DOMAIN || 'swop.id',
  BASE_MAINNET_URL: process.env.BASE_MAINNET_URL || 'test',
  MORALIS_API_KEY: process.env.MORALIS_API_KEY || 'test',
  ALCHEMY_BEARER_TOKEN: process.env.ALCHEMY_BEARER_TOKEN || 'test',
  PRIVY_APP_ID: process.env.PRIVY_APP_ID || '',
  PRIVY_APP_SECRET: process.env.PRIVY_APP_SECRET || '',
  // Comma-separated allowlist of JWT `admin` subjects accepted by the
  // web-admin middleware (verifyWeb). Empty by default: nobody is allowed,
  // there is no hardcoded username and no default backdoor.
  WEB_ADMIN_USERNAMES: process.env.WEB_ADMIN_USERNAMES || '',
};
