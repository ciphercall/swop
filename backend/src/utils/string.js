const crypto = require('crypto');
const { AES, enc } = require('crypto-js');
require('dotenv').config();

const { JWT_SECRET } = require('../config');
const secret = JWT_SECRET || 'secret';
/* eslint-disable */

const makeid = (length) => {
  let result = '';
  const characters = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const charactersLength = characters.length;
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
};

const randomNumber = (min, max) => {
  return Math.floor(Math.random() * (max - min) + min);
};

const encryptMessage = async (message) => {
  // Encrypt
  const ciphertext = AES.encrypt(message, secret).toString();
  return ciphertext;
};

const decryptMessage = async (message) => {
  try {
    const bytes = AES.decrypt(message, secret);
    const originalText = bytes.toString(enc.Utf8);
    return originalText;
  } catch (error) {
    console.error('Decryption error:', error);
    return ''; // or handle the error appropriately
  }
};

const generateFileName = (bytes = 32) =>
  crypto.randomBytes(bytes).toString('hex');

module.exports = {
  makeid,
  randomNumber,
  encryptMessage,
  decryptMessage,
  generateFileName,
};
