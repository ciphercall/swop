const fs = require('fs');
const path = require('path');

// Apple Wallet (.pkpass) support needs a PKPass signing certificate that is NOT
// part of the repository: ./certs/{wwdr.pem,signerCert.pem,signerKey.pem} plus
// the private-key passphrase (PASS_CERT_PASSWORD). The files are deployment
// secrets and .gitignore/.dockerignore exclude them.
//
// getPassOptions() returns null when the certificate files or the passphrase
// are missing, so every pass endpoint can answer 503 instead of throwing a
// filesystem error. Nothing in this module reads certificates at require time.
const MODEL_PATH = path.resolve(process.cwd(), 'passModels/custom.pass');
const CERT_DIR = path.resolve(process.cwd(), 'certs');
// Generated .pkpass files are written here (mounted as a named volume in the
// fleet compose so nothing is lost on container recreation).
const OUTPUT_DIR = path.resolve(process.cwd(), 'passes');

function getPassOutputPath() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  return path.join(OUTPUT_DIR, 'pass.pkpass');
}

function readCert(fileName) {
  try {
    return fs.readFileSync(path.join(CERT_DIR, fileName));
  } catch (error) {
    return null;
  }
}

function isPassConfigured() {
  return Boolean(
    process.env.PASS_CERT_PASSWORD &&
      readCert('wwdr.pem') &&
      readCert('signerCert.pem') &&
      readCert('signerKey.pem')
  );
}

function getPassOptions() {
  const wwdr = readCert('wwdr.pem');
  const signerCert = readCert('signerCert.pem');
  const signerKey = readCert('signerKey.pem');
  const signerKeyPassphrase = process.env.PASS_CERT_PASSWORD || '';

  if (!wwdr || !signerCert || !signerKey) return null;
  if (!signerKeyPassphrase) return null;

  return {
    model: MODEL_PATH,
    certificates: {
      wwdr,
      signerCert,
      signerKey,
      signerKeyPassphrase,
    },
  };
}

// Pass fields that used to be hardcoded in the handlers. Values come from the
// environment so no token or certificate identifier lives in the source.
function getPassOverrides(overrides = {}) {
  const result = {
    authenticationToken: process.env.PASS_AUTH_TOKEN || '',
    webServiceURL: process.env.PASS_WEB_SERVICE_URL || 'https://swopme.co',
    ...overrides,
  };
  if (process.env.PASS_TYPE_IDENTIFIER) {
    result.passTypeIdentifier = process.env.PASS_TYPE_IDENTIFIER;
  }
  if (process.env.PASS_TEAM_IDENTIFIER) {
    result.teamIdentifier = process.env.PASS_TEAM_IDENTIFIER;
  }
  return result;
}

const PASS_NOT_CONFIGURED_MESSAGE =
  'Apple Wallet pass generation is not configured (missing signing certificates or PASS_CERT_PASSWORD)';

module.exports = {
  getPassOptions,
  getPassOverrides,
  getPassOutputPath,
  isPassConfigured,
  PASS_NOT_CONFIGURED_MESSAGE,
};
