const { Client } = require('@xmtp/xmtp-js');
const { Wallet } = require('ethers');

async function createXmtpClient(privateKey) {
  // const privateKey = process.env.XMTP_PRIVATE_KEY; // Accessing private key from environment variable
  const wallet = new Wallet(privateKey);
  // return await Client.create(wallet);
  return Client.create(wallet, { env: 'production' });
}

module.exports = createXmtpClient;
