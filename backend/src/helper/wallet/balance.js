const { ethers } = require('ethers');
const { LAMPORTS_PER_SOL, PublicKey } = require('@solana/web3.js');

const { ethereum, polygon, solana } = require('../../utils/provider');

const getSolBalance = async (address) => {
  try {
    const solanaProvider = solana;
    const balance = await solanaProvider.getBalance(new PublicKey(address));
    return balance / LAMPORTS_PER_SOL;
  } catch (error) {
    console.error(
      `Failed to fetch Solana balance for address ${address}:`,
      error
    );
    return 0;
  }
};

const getEthBalance = async (address) => {
  try {
    const ethProvider = ethereum;
    const balance = await ethProvider.getBalance(address);
    return Number(ethers.utils.formatEther(balance));
  } catch (error) {
    console.error(
      `Failed to fetch Ethereum balance for address ${address}:`,
      error
    );
    return 0;
  }
};

const getPolygonBalance = async (address) => {
  try {
    const polygonProvider = polygon;
    const balance = await polygonProvider.getBalance(address);
    return Number(ethers.utils.formatEther(balance));
  } catch (error) {
    console.error(
      `Failed to fetch Polygon balance for address ${address}:`,
      error
    );
    return 0;
  }
};

const getNativeTokenBalance = async (address, tokenType) => {
  try {
    switch (tokenType) {
      case 'sol':
        return await getSolBalance(address);
      case 'eth':
        return await getEthBalance(address);
      case 'matic':
        return await getPolygonBalance(address);
      default:
        console.error(`Invalid token type: ${tokenType}`);
        return 0;
    }
  } catch (error) {
    console.error(
      `Failed to fetch balance for address ${address} with token type ${tokenType}:`,
      error
    );
    return 0;
  }
};

module.exports = {
  getSolBalance,
  getEthBalance,
  getPolygonBalance,
  getNativeTokenBalance,
};
