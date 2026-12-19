const bip39 = require('bip39');
const bitcoin = require('bitcoinjs-lib');
const ecc = require('tiny-secp256k1');
const bchaddr = require('bchaddrjs');
const { BIP32Factory } = require('bip32');
const litecoin = require('litecore-lib');
const { derivePath } = require('ed25519-hd-key');
const { Keypair } = require('@solana/web3.js');

const bip32 = BIP32Factory(ecc);
const getSolanaAddress = async (mnemonic, walletIndex) => {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const seedBuffer = Buffer.from(seed);
  const path44Change = `m/44'/501'/${walletIndex}'/0'`;
  const derivedSeed = derivePath(path44Change, seedBuffer.toString('hex')).key;
  const keypair = Keypair.fromSeed(derivedSeed);
  const address = keypair.publicKey.toBase58();
  const privatekey = Buffer.from(keypair.secretKey);
  const obj = {
    address: address.toString(),
    privateKey: privatekey.toString('hex'),
  };
  return obj;
};

const bitcoinAddress = async (mnemonic, walletIndex) => {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const keypair = bip32
    .fromSeed(seed)
    .derivePath(`m/84'/0'/0'/0/${walletIndex}`);
  const { address } = bitcoin.payments.p2wpkh({
    pubkey: keypair.publicKey,
  });
  return address;
};

const bitcoinCashAddress = async (mnemonic, walletIndex) => {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const keypair3 = bip32
    .fromSeed(seed)
    .derivePath(`m/44'/145'/0'/0/${walletIndex}`);
  const bip145Address = bitcoin.payments.p2pkh({
    pubkey: keypair3.publicKey,
  }).address;
  const { toCashAddress } = bchaddr;
  const cashAddress = toCashAddress(bip145Address);
  return cashAddress;
};

const liteCoinAddress = async (mnemonic, walletIndex) => {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  //const path84Change = `m/84'/2'/${walletIndex}'/0'`;
  const hdNode = litecoin.HDPrivateKey.fromSeed(seed);
  const ltcAddress = hdNode.publicKey.toAddress();
  return ltcAddress.toString();
};

module.exports = {
  getSolanaAddress,
  bitcoinAddress,
  bitcoinCashAddress,
  liteCoinAddress,
};
