const { sendEvmToken, redeemEvmToken } = require('./evm');
const { sendSolanaToken, redeemSolanaToken } = require('./solana');

module.exports = {
  sendEvmToken,
  redeemEvmToken,
  sendSolanaToken,
  redeemSolanaToken,
};
