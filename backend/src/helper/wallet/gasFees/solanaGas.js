const { Connection } = require('@solana/web3.js');

const { SOLANA_MAINNET_URL } = require('../../../config');

// Get gas fee for Solana
const solanaGasFee = async () => {
  try {
    const connection = new Connection(SOLANA_MAINNET_URL || '');
    const blockhash = await connection.getRecentBlockhash();
    const { lamportsPerSignature } = blockhash.feeCalculator;

    // Convert lamports to SOL
    const lamportsPerSol = 10 ** 9; // 1 SOL = 1,000,000,000 lamports
    const fee = lamportsPerSignature / lamportsPerSol;

    return Number(fee);
  } catch (error) {
    return 0;
  }
};

module.exports = {
  solanaGasFee,
};
