const CryptoJS = require('crypto-js');
const ethers = require('ethers');
const axios = require('axios');
const bip39 = require('bip39');
const bitcoin = require('bitcoinjs-lib');
const { BIP32Factory } = require('bip32');
const ecc = require('tiny-secp256k1');
const bchaddr = require('bchaddrjs');
const { derivePath } = require('ed25519-hd-key');
const nacl = require('tweetnacl');
const {
  Account,
  Keypair,
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} = require('@solana/web3.js');

const litecoin = require('litecore-lib');
const ethjsUnit = require('ethjs-unit');
const {
  getOrCreateAssociatedTokenAccount,
  createTransferInstruction,
} = require('@solana/spl-token');
const { getRandomInt } = require('../../utils/commonFunctions');

// wrap a tiny-secp256k1 compatible implementation
const bip32 = BIP32Factory(ecc);
const Wallet = require('../../models/Wallet');
const catchAsync = require('../../utils/catchAsync');
const contractAbi = require('../../utils/contractAbi');
const erc1155Abi = require('../../utils/erc1155Abi');
const erc721Abi = require('../../utils/erc721Abi');
const {
  ethereum,
  polygon,
  solana,
  goerli,
  mumbai,
  base,
} = require('../../utils/provider');
const AppError = require('../../utils/appError');
const {
  getDataFromRedis,
  setDataInRedis,
  setDataInRedisWithDuration,
} = require('../../utils/redis');

const ethProvider = ethereum;
const polygonProvider = polygon;
const solanaProvider = solana;
const baseProvider = base;
const {
  ETHEREUM_MAINNET_URL,
  ETHEREUM_TESTNET_URL,
  POLYGON_MAINNET_URL,
  POLYGON_TESTNET_URL,
  ETHERSCAN_API_KEY_TOKEN,
  POLYGONSCAN_API_KEY_TOKEN,
  COIN_RANKING_API_KEY,
  SOLANA_MAINNET_URL,
  SOLSCAN_API_KEY,
} = require('../../config');
const accountNodeInfo = async (mnemonic, accountNumber) => {
  const HDNode = await ethers.utils.HDNode.fromMnemonic(mnemonic);
  // we will get N'th account address by entering "N" to this string `m/44'/60'/0'/0/${N}`
  const derivedNode = await HDNode.derivePath(
    `m/44'/60'/0'/0/${accountNumber}`
  );
  return derivedNode;
};

const getBalance = async (address) => {
  const { ethAddress, solanaAddress, btcAddress } = address;
  try {
    const [etherBalance, polygonBalance, solanaBalance] = await Promise.all([
      ethProvider.getBalance(ethAddress),
      polygonProvider.getBalance(ethAddress),
      solanaProvider.getBalance(new PublicKey(solanaAddress)),
    ]);

    const balanceInEth = ethers.utils.formatEther(etherBalance);
    const balanceInPolygon = ethers.utils.formatEther(polygonBalance);
    const balanceInSolana = solanaBalance / 1000000000;

    return {
      balanceInEth: Number(balanceInEth),
      balanceInPolygon: Number(balanceInPolygon),
      balanceInSolana: Number(balanceInSolana),
    };
  } catch (error) {
    // Handle any errors that occur during balance retrieval
    console.error('Error retrieving balances:', error);
    return {
      balanceInEth: 0,
      balanceInPolygon: 0,
      balanceInSolana: 0,
    };
  }
};

const getSolanaAddress = async (mnemonic, walletIndex) => {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const path44Change = `m/44'/501'/${walletIndex}'/0'`;
  const derivedSeed = await derivePath(path44Change, seed).key;
  const acc = new Account(nacl.sign.keyPair.fromSeed(derivedSeed).secretKey);
  const obj = {
    address: acc.publicKey.toString(),
    privateKey: acc.secretKey.toString('hex'),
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

const getBalanceApi = catchAsync(async (req, res, next) => {
  try {
    const etherBalance = await ethProvider.getBalance(req.params.address);
    const balanceInEth = ethers.utils.formatEther(etherBalance);
    return res.status(200).send({
      balanceInEth,
    });
  } catch (err) {
    return next(new AppError(`Invalid address`, 400));
  }
});

const sendETH = async ({ privateKey, receiverAddress, tokenAmount }) => {
  try {
    const walletObj = new ethers.Wallet(privateKey, ethProvider);

    const transactionObject = {
      to: receiverAddress,
      value: ethers.utils.parseEther(tokenAmount.toString()),
    };

    const transferResult = await walletObj.sendTransaction(transactionObject);
    return transferResult;
  } catch (error) {
    console.log(error);
  }
};

const sendMatic = async ({
  privateKey,
  receiverAddress,
  tokenAmount,
  senderAddress,
}) => {
  try {
    const walletObj = new ethers.Wallet(privateKey, polygonProvider);
    const gasPriceInfo = await polygonProvider.getFeeData();
    const transactionParameters = {
      from: senderAddress,
      to: receiverAddress,
      data: '0x',
      value: ethers.utils.parseEther(tokenAmount),
      gasLimit: ethers.utils.hexlify(21000),
      gasPrice: gasPriceInfo.maxFeePerGas,
    };

    const transferResult = await walletObj.sendTransaction(
      transactionParameters
    );
    return transferResult;
  } catch (error) {
    console.log(error);
  }
};

const sendSolana = async ({
  solanaPrivateKey,
  receiverAddress,
  tokenAmount,
  senderAddress,
}) => {
  // Connect to the Solana cluster
  const connection = new Connection(SOLANA_MAINNET_URL);

  // Create a Keypair from the sender's private key
  const fromKeypair = Keypair.fromSecretKey(
    Buffer.from(solanaPrivateKey, 'hex')
  );

  // Create a PublicKey from the recipient's address
  const toPublicKey = new PublicKey(receiverAddress);

  // convert decimals to lamports
  const amount = tokenAmount * 10 ** 9;

  // Get the recent blockhash
  const recentBlockhash = await connection.getRecentBlockhash();

  // Create a new transaction
  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: fromKeypair.publicKey,
      toPubkey: toPublicKey,
      lamports: amount, // Amount to transfer in lamports
    })
  );

  // Sign the transaction with the sender's private key and the recent blockhash
  transaction.feePayer = fromKeypair.publicKey;
  transaction.recentBlockhash = recentBlockhash.blockhash;
  transaction.sign(fromKeypair);

  // Send and confirm the transaction
  const signature = await sendAndConfirmTransaction(connection, transaction, [
    fromKeypair,
  ]);
  return signature;
};

const sendSplTokens = async ({
  solanaPrivateKey,
  receiverAddress,
  tokenAmount,
  senderAddress,
  decimals,
  contractAddress,
}) => {
  // Connect to the Solana cluster
  const SOLANA_CONNECTION = new Connection(SOLANA_MAINNET_URL);
  const DESTINATION_WALLET = receiverAddress;
  const MINT_ADDRESS = contractAddress; //You must change this value!
  const TRANSFER_AMOUNT = Number(tokenAmount) * 10 ** decimals;

  // Create a Keypair from the sender's private key
  const FROM_KEYPAIR = Keypair.fromSecretKey(
    Buffer.from(solanaPrivateKey, 'hex')
  );

  const sourceAccount = await getOrCreateAssociatedTokenAccount(
    SOLANA_CONNECTION,
    FROM_KEYPAIR,
    new PublicKey(MINT_ADDRESS),
    FROM_KEYPAIR.publicKey
  );

  const destinationAccount = await getOrCreateAssociatedTokenAccount(
    SOLANA_CONNECTION,
    FROM_KEYPAIR,
    new PublicKey(MINT_ADDRESS),
    new PublicKey(DESTINATION_WALLET)
  );

  const tx = new Transaction();
  tx.add(
    createTransferInstruction(
      sourceAccount.address,
      destinationAccount.address,
      FROM_KEYPAIR.publicKey,
      TRANSFER_AMOUNT
    )
  );

  const latestBlockHash = await SOLANA_CONNECTION.getLatestBlockhash(
    'confirmed'
  );
  tx.recentBlockhash = await latestBlockHash.blockhash;
  const signature = await sendAndConfirmTransaction(SOLANA_CONNECTION, tx, [
    FROM_KEYPAIR,
  ]);

  return signature;
};

const sendEthTokens = async ({
  contractAddress,
  tokenAmount,
  receiverAddress,
  privateKey,
  decimals,
}) => {
  const wallet = new ethers.Wallet(privateKey, ethProvider);

  const contract = new ethers.Contract(
    contractAddress,
    contractAbi,
    ethProvider
  );
  const walletSigner = contract.connect(wallet);

  const amountInWei = ethers.utils.parseUnits(tokenAmount.toString(), decimals);

  const transferResult = await walletSigner.transfer(
    receiverAddress,
    amountInWei
  );

  return transferResult;

  //await transferResult.wait();
};

const sendMaticTokens = async ({
  contractAddress,
  tokenAmount,
  receiverAddress,
  privateKey,
  decimals,
  senderAddress,
}) => {
  const wallet = new ethers.Wallet(privateKey, polygonProvider);
  const gasPriceInfo = await polygonProvider.getFeeData();

  const contract = new ethers.Contract(
    contractAddress,
    contractAbi,
    polygonProvider
  );
  const walletSigner = contract.connect(wallet);

  const amountInWei = ethers.utils.parseUnits(tokenAmount.toString(), decimals);

  const nonce = await polygonProvider.getTransactionCount(wallet.getAddress());

  const gasLimit = 240000;

  const transferResult = await walletSigner.transfer(
    receiverAddress,
    amountInWei,
    {
      nonce,
      gasLimit,
      gasPrice: gasPriceInfo.maxFeePerGas,
    }
  );
  return transferResult;
};

const storeWallet = catchAsync(async (req, res) => {
  const { userId, username, address } = req.body;
  const user = await Wallet.findOne({
    username: {
      $regex: new RegExp(`^${username}$`, 'i'),
    },
  });
  if (!user) {
    const wallet = new Wallet({
      createdBy: userId,
      username,
      address,
    });
    await wallet.save();
    return res
      .status(200)
      .send({ state: 'success', message: 'wallet added successfully' });
  }
  return res
    .status(200)
    .send({ state: 'success', message: 'Username already exist' });
});

const checkUsername = catchAsync(async (req, res) => {
  const user = await Wallet.findOne({
    username: {
      $regex: new RegExp(`^${req.params.username}$`, 'i'),
    },
  });
  if (user)
    return res
      .status(200)
      .send({ state: 'failed', message: 'User name already exists' });
  return res
    .status(200)
    .send({ state: 'success', message: 'username not found' });
});

const checkUsernameWithAddress = catchAsync(async (req, res) => {
  const user = await Wallet.findOne({ address: req.params.address });
  if (user)
    return res.status(200).send({
      state: true,
      message: 'Username found',
      user_name: user.username,
    });
  return res.status(200).send({ state: false, message: 'username not found' });
});

const checkAddressWithUserName = catchAsync(async (req, res) => {
  const user = await Wallet.find({
    username: {
      $regex: new RegExp(req.params.userName, 'i'),
    },
  });
  if (user)
    return res.status(200).send({
      state: true,
      message: 'Address found',
      user,
    });
  return res.status(200).send({ state: false, message: 'Address not found' });
});

const createWallet = catchAsync(async (req, res) => {
  try {
    const wallet = ethers.Wallet.createRandom();
    const avatarNum = getRandomInt(1, 41);
    const walletAccounts = [
      {
        address: wallet.address,
        name: '',
        nodeNumber: 0,
        avatarNum,
      },
    ];
    if (wallet) {
      const solAddress = await getSolanaAddress(wallet.mnemonic.phrase, 0);
      const btc = await bitcoinAddress(wallet.mnemonic.phrase, 0);

      const { balanceInEth, balanceInPolygon, balanceInSolana } =
        await getBalance({
          ethAddress: wallet.address,
          solanaAddress: solAddress.address,
          btcAddress: btc,
        });

      return res.status(200).send({
        state: 'success',
        activeWalletObject: wallet,
        walletAddress: wallet.address,
        activeNetwork: 'ethereum',
        walletAccounts,
        mnemonic: wallet.mnemonic.phrase,
        privateKey: wallet.privateKey,
        solanaPrivateKey: solAddress.privateKey,
        solanaAddress: solAddress.address,
        balanceInPolygon,
        balanceInSolana,
        // user_name: userName,
      });
    }
    // Throw an error if the wallet could not be created
    throw new Error('Create wallet error');
  } catch (err) {
    return res
      .status(400)
      .send({ state: 'failed', message: 'Create wallet error' });
  }
});

const encrypt = catchAsync(async (req, res) => {
  // Generate a random salt value
  const salt = CryptoJS.lib.WordArray.random(16);
  // Generate the key using PBKDF2 with a high number of iterations
  const key = await CryptoJS.PBKDF2(req.body.password, salt, {
    keySize: 128 / 32,
    iterations: 10000,
  });

  // Encrypt the message using AES-256
  const encrypted = CryptoJS.AES.encrypt(req.body.message, key, {
    mode: CryptoJS.mode.CTR,
    iv: salt,
    padding: CryptoJS.pad.NoPadding,
  }).toString();

  return res.status(200).send({
    state: 'success',
    iv: salt.toString(CryptoJS.enc.Hex),
    cipher: encrypted,
  });
});

const decrypt = catchAsync(async (req, res) => {
  /*
  params:
  password,
  iv,
  encrypted
   */
  const iv = CryptoJS.enc.Hex.parse(req.body.iv);
  // Generate the key using PBKDF2 with a high number of iterations
  const key = await CryptoJS.PBKDF2(req.body.password, iv, {
    keySize: 128 / 32,
    iterations: 10000,
  });
  // Decrypt the message using AES-256
  const decrypted = CryptoJS.AES.decrypt(req.body.encrypted, key, {
    mode: CryptoJS.mode.CTR,
    iv,
    padding: CryptoJS.pad.NoPadding,
  });

  try {
    // Convert the decrypted message from a WordArray to a string
    const phrase = decrypted.toString(CryptoJS.enc.Utf8);
    //get private by using menmonic

    let etherBalance = 0;
    let polygonBalance = 0;
    let solBalance = 0;

    const wallet = ethers.Wallet.fromMnemonic(phrase);
    const nodeInfo = await accountNodeInfo(phrase, 0);
    const walletAddress = nodeInfo.address;
    const solAddress = await getSolanaAddress(phrase, 0);
    const btc = await bitcoinAddress(phrase, 0);

    const { balanceInEth, balanceInPolygon, balanceInSolana } =
      await getBalance({
        ethAddress: wallet.address,
        solanaAddress: solAddress.address,
        btcAddress: btc,
      });
    etherBalance = balanceInEth;
    polygonBalance = balanceInPolygon;
    solBalance = balanceInSolana;
    const avatarNum = getRandomInt(1, 41);
    const walletAccounts = [
      {
        address: walletAddress,
        name: '',
        nodeNumber: 0,
        avatarNum,
      },
    ];
    return res.status(200).send({
      state: 'success',
      mnemonic: phrase,
      activeWalletObject: wallet,
      privateKey: wallet.privateKey,
      solanaPrivateKey: solAddress.privateKey,
      walletAddress,
      activeNetwork: 'ethereum',
      walletAccounts,
      balanceInEth: etherBalance,
      balanceInPolygon: polygonBalance,
      balanceInSolana: solBalance,
      solanaAddress: solAddress.address,
      btcAddress: btc,
    });
  } catch (error) {
    return res.status(400).send({
      state: false,
      mnemonic: null,
    });
  }
});

const getWalletFromMnemonic = catchAsync(async (req, res) => {
  try {
    // eslint-disable-next-line no-shadow
    const wallet = ethers.Wallet.fromMnemonic(
      req.body.phrase,
      `m/44'/60'/0'/0/0`
    );
    const walletObject = {
      _isSigner: wallet._isSigner,
      _signingKey: wallet._signingKey,
      address: wallet.address,
      _mnemonic: wallet._mnemonic,
      provider: wallet.provider,
    };
    // const nodeInfo = await accountNodeInfo(req.body.phrase, 0);
    const walletAddress = wallet.address;
    const avatarNum = getRandomInt(1, 41);
    const solAddress = await getSolanaAddress(req.body.phrase, 0);
    const btc = await bitcoinAddress(req.body.phrase, 0);
    const { balanceInEth, balanceInPolygon, balanceInSolana } =
      await getBalance({
        ethAddress: walletAddress,
        solanaAddress: solAddress.address,
        btcAddress: btc,
      });

    const walletAccounts = [
      {
        address: walletAddress,
        name: '',
        nodeNumber: 0,
        avatarNum,
      },
    ];

    return res.status(200).send({
      state: 'success',
      mnemonic: req.body.phrase,
      activeWalletObject: JSON.stringify(wallet),
      privateKey: wallet.privateKey,
      solanaPrivateKey: solAddress.privateKey,
      walletAddress,
      activeNetwork: 'ethereum',
      walletAccounts,
      balanceInEth,
      balanceInPolygon,
      balanceInSolana,
      btcAddress: btc,
      solanaAddress: solAddress.address,
    });
  } catch (err) {
    return res.status(400).send({
      state: 'failed',
      message: err.reason,
    });
  }
});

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

const fetchWalletData = catchAsync(async (req, res) => {
  /*
  params:
  phrase
  activeWalletNodeNumber
  */
  const walletIndex = req.body.activeWalletNodeNumber;
  const wallet = ethers.Wallet.fromMnemonic(
    req.body.phrase,
    `m/44'/60'/0'/0/${walletIndex}`
  );
  const mnemonic = req.body.phrase;
  const solAddress = await getSolanaAddress(mnemonic, walletIndex);
  const walletAddress = wallet.address;
  const btc = await bitcoinAddress(mnemonic, walletIndex);
  const { balanceInEth, balanceInPolygon, balanceInSolana } = await getBalance({
    ethAddress: walletAddress,
    solanaAddress: solAddress.address,
    btcAddress: btc,
  });
  //Different blockchain address
  const btcCash = await bitcoinCashAddress(mnemonic, walletIndex);
  const ltc = await liteCoinAddress(mnemonic, walletIndex);

  return res.status(200).send({
    mnemonic,
    activeWalletObject: wallet,
    privateKey: wallet.privateKey,
    solanaPrivateKey: solAddress.privateKey,
    walletAddress,
    balanceInEth,
    balanceInPolygon,
    balanceInSolana,
    btcAddress: btc,
    btcCashAddress: btcCash,
    solanaAddress: solAddress.address,
    liteCoinAddress: ltc,
  });
});

function formatFeeHistory(result, includePending, historicalBlocks) {
  let blockNum = result.oldestBlock;
  let index = 0;
  const blocks = [];
  while (blockNum < result.oldestBlock + historicalBlocks) {
    blocks.push({
      number: blockNum,
      baseFeePerGas: Number(result.baseFeePerGas[index]),
      gasUsedRatio: Number(result.gasUsedRatio[index]),
      priorityFeePerGas: result.reward[index].map((x) => Number(x)),
    });
    blockNum += 1;
    index += 1;
  }
  if (includePending) {
    blocks.push({
      number: 'pending',
      baseFeePerGas: Number(result.baseFeePerGas[historicalBlocks]),
      gasUsedRatio: NaN,
      priorityFeePerGas: [],
    });
  }
  return blocks;
}

const etherGasFee = async (tokenType) => {
  const gasPriceInfo = await ethProvider.getFeeData();
  const gasLimit = tokenType === 'native' ? 21000 : 65000;

  const maxFeePerGasWei = Number(gasPriceInfo.maxFeePerGas._hex) * gasLimit;

  const maxGasFeeInEther = ethjsUnit
    .fromWei(maxFeePerGasWei, 'ether')
    .toString();

  return Number(maxGasFeeInEther).toFixed(4);
};

const polygonGasFee = async (tokenType) => {
  const gasLimit = tokenType === 'native' ? 21000 : 65000;
  const gasPriceInfo = await polygonProvider.getFeeData();
  const gasPriceWei = Number(gasPriceInfo.gasPrice._hex) * gasLimit;

  const fastGasFeeInMatic = (gasPriceWei / 10 ** 18).toFixed(4);

  return fastGasFeeInMatic;
};

const baseGasFee = async (tokenType) => {
  const gasPriceInfo = await baseProvider.getFeeData();
  const gasLimit = tokenType === 'native' ? 21000 : 65000;
  // Convert hexadecimal values to decimal
  const maxFeePerGasWei = Number(gasPriceInfo.maxFeePerGas._hex) * gasLimit;

  const maxGasFeeInEther = ethjsUnit
    .fromWei(maxFeePerGasWei, 'ether')
    .toString();

  return Number(maxGasFeeInEther).toFixed(5);
};

const solanaGasFee = async (tokenType) => {
  // calculate current solana gas fee

  try {
    const connection = new Connection(SOLANA_MAINNET_URL);
    const blockhash = await connection.getRecentBlockhash();
    const { lamportsPerSignature } = blockhash.feeCalculator;

    // Convert lamports to SOL
    const lamportsPerSol = 10 ** 9; // 1 SOL = 1,000,000,000 lamports
    const fee = lamportsPerSignature / lamportsPerSol;

    return Number(fee);
  } catch (error) {
    console.error('Error:', error.message);
  }
};

const calculateGasFee = catchAsync(async (req, res) => {
  console.log('req.body', req.body);
  const { balanceInEth, balanceInPolygon, balanceInSolana } = await getBalance({
    ethAddress: req.body.address,
    solanaAddress: req.body.solanaAddress,
    btcAddress: req.body.btcAddress,
  });

  if (req.body.network === 'ethereum') {
    if (balanceInEth > 0) {
      const gasFeeInEther = await etherGasFee(req.body.tokenType);
      return res.status(200).send({
        networkFee: gasFeeInEther,
      });
    }

    return res.status(500).send({
      message: 'Insufficent balance',
    });
  }
  if (req.body.network === 'polygon') {
    if (balanceInPolygon > 0) {
      const gasFeeInMatic = await polygonGasFee(req.body.tokenType);
      return res.status(200).send({
        networkFee: gasFeeInMatic,
      });
    }
  }
  if (req.body.network === 'base') {
    if (balanceInPolygon > 0) {
      const gasFeeInMatic = await baseGasFee(req.body.tokenType);
      return res.status(200).send({
        networkFee: gasFeeInMatic,
      });
    }
  }
  if (req.body.network === 'solana') {
    if (balanceInSolana > 0) {
      const gasFeeInSol = await solanaGasFee(req.body.tokenType);
      return res.status(200).send({
        networkFee: gasFeeInSol?.toString(),
      });
    }
  }

  return res.status(500).send({
    message: 'Insufficent balance',
  });
});

const sendTokensInEthereumNetwork = async ({
  tokenType,
  tokenAmount,
  balanceInEth,
  privateKey,
  receiverAddress,
  contractAddress,
  decimals,
}) => {
  const gasFeeInEther = await etherGasFee(tokenType);
  if (balanceInEth < gasFeeInEther) {
    return false;
  }
  if (tokenType === 'native') {
    const totalAmount = gasFeeInEther + Number(tokenAmount);
    if (balanceInEth < totalAmount) {
      return false;
    }
    const txObj = await sendETH({ privateKey, receiverAddress, tokenAmount });

    return { transaction_hash: txObj.hash, balanceInEth };
  }

  const txObj = await sendEthTokens({
    contractAddress,
    tokenAmount,
    receiverAddress,
    privateKey,
    decimals,
  });

  return {
    transaction_hash: txObj.hash,
    balanceInEth,
  };
};

const sendTokensInPolygonNetwork = async ({
  tokenType,
  tokenAmount,
  balanceInPolygon,
  privateKey,
  receiverAddress,
  contractAddress,
  decimals,
  senderAddress,
}) => {
  const gasFeeInMatic = await polygonGasFee(tokenType);

  if (balanceInPolygon < gasFeeInMatic) {
    return false;
  }
  if (tokenType === 'native') {
    if (balanceInPolygon < gasFeeInMatic + Number(tokenAmount)) {
      return false;
    }
    const txObj = await sendMatic({
      privateKey,
      receiverAddress,
      tokenAmount,
      senderAddress,
    });
    return {
      transaction_hash: txObj.hash,
      balanceInPolygon,
    };
  }

  const txObj = await sendMaticTokens({
    contractAddress,
    tokenAmount,
    receiverAddress,
    privateKey,
    decimals,
    senderAddress,
  });
  return {
    transaction_hash: txObj.hash,
    balanceInPolygon,
  };
};

const sendSolanaToken = async ({
  tokenType,
  balanceInSolana,
  tokenAmount,
  solanaPrivateKey,
  receiverAddress,
  decimals,
  contractAddress,
}) => {
  const gasFeeInSol = await solanaGasFee(tokenType);
  if (balanceInSolana < gasFeeInSol) {
    return false;
  }

  if (tokenType === 'native') {
    if (balanceInSolana < gasFeeInSol + Number(tokenAmount)) {
      return false;
    }
    const hash = await sendSolana({
      solanaPrivateKey,
      receiverAddress,
      tokenAmount,
    });
    return {
      transaction_hash: hash,
      balanceInSolana,
    };
  }

  const txObj = await sendSplTokens({
    solanaPrivateKey,
    receiverAddress,
    tokenAmount,
    decimals,
    contractAddress,
  });
  return {
    transaction_hash: txObj.hash,
    balanceInSolana,
  };
};

const sendToken = catchAsync(async (req, res, next) => {
  const {
    contractAddress,
    tokenAmount,
    receiverAddress,
    ethAddress,
    solanaAddress,
    btcAddress,
    privateKey,
    solanaPrivateKey,
    network,
    decimals,
    tokenType,
  } = req.body;

  const { balanceInEth, balanceInPolygon, balanceInSolana } = await getBalance({
    ethAddress,
    solanaAddress,
    btcAddress,
  });

  try {
    let txResult;

    switch (network) {
      case 'ethereum':
        txResult = await sendTokensInEthereumNetwork({
          tokenType,
          tokenAmount,
          balanceInEth,
          privateKey,
          receiverAddress,
          contractAddress,
          decimals,
        });
        break;
      case 'polygon':
        txResult = await sendTokensInPolygonNetwork({
          tokenType,
          tokenAmount,
          balanceInPolygon,
          privateKey,
          receiverAddress,
          contractAddress,
          decimals,
          senderAddress: ethAddress,
        });
        break;
      case 'solana':
        txResult = await sendSolanaToken({
          tokenType,
          balanceInSolana,
          tokenAmount,
          solanaPrivateKey,
          receiverAddress,
          decimals,
          contractAddress,
        });
        break;
      default:
        return false;
    }

    if (!txResult) {
      return res
        .status(400)
        .json({ message: 'Insufficient balance to cover gas fee' });
    }
    return res.status(200).json(txResult);
  } catch (error) {
    return next(new AppError(`Insufficient balance`, 400));
  }
});

const fetchERC20TokenDataAndCache = async (address, baseURL) => {
  if (!address) return [];
  const data = JSON.stringify({
    jsonrpc: '2.0',
    method: 'alchemy_getTokenBalances',
    headers: {
      'Content-Type': 'application/json',
    },
    params: [`${address}`],
    id: 42,
  });

  const options = {
    method: 'post',
    url: baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
    data,
  };

  // fetching the token balances
  const response = await axios.request(options);
  const { result } = response.data;

  // Remove tokens with zero balance
  // const nonZeroBalances = await balances.tokenBalances.filter(
  //   (token) =>
  //     token.tokenBalance !==
  //     '0x0000000000000000000000000000000000000000000000000000000000000000'
  // );

  // Loop through all tokens with non-zero balance
  const tokens = await result.tokenBalances.map(async (token) => {
    // Get balance of token
    let balance = token.tokenBalance;
    // options for making a request to get the token metadata
    const config = {
      method: 'POST',
      url: baseURL,
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
      },
      data: {
        id: 1,
        jsonrpc: '2.0',
        method: 'alchemy_getTokenMetadata',
        params: [token.contractAddress],
      },
    };

    // getting the token metadata
    const metadata = await axios.request(config);

    // Compute token balance in human-readable format
    balance /= 10 ** metadata.data.result.decimals;
    balance = balance.toFixed(2);
    const tokenObj = {
      contractAddress: token.contractAddress,
      balance,
      metadata: metadata.data.result,
    };

    return tokenObj;
  });
  const tokenData = await Promise.all(tokens);

  return tokenData;
};

const ethToken = async (address) => {
  const cacheData = await getDataFromRedis(`ethTokenDataOf${address}`);
  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    return parsedData;
  }

  const fetchdata = await fetchERC20TokenDataAndCache(
    address,
    ETHEREUM_MAINNET_URL
  );
  await setDataInRedisWithDuration(
    `ethTokenDataOf${address}`,
    120,
    JSON.stringify(fetchdata)
  );
  return fetchdata;
};

const polygonToken = async (address) => {
  const cacheData = await getDataFromRedis(`polygonTokenDataOf${address}`);
  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    return parsedData;
  }

  const fetchdata = await fetchERC20TokenDataAndCache(
    address,
    POLYGON_MAINNET_URL
  );
  await setDataInRedisWithDuration(
    `polygonTokenDataOf${address}`,
    120,
    JSON.stringify(fetchdata)
  );
  return fetchdata;
};

const splTokenMetaData = async (mint) => {
  try {
    const options = {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        token: SOLSCAN_API_KEY,
      },
      url: `https://pro-api.solscan.io/v1.0/token/meta?tokenAddress=${mint}`,
    };
    const { data } = await axios.request(options);
    return data;
  } catch (error) {
    return null;
  }
};

const splToken = async (address) => {
  const cacheData = await getDataFromRedis(`splTokenDataOf${address}`);

  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    return parsedData;
  }

  // const publicKey = new PublicKey(address);

  // const tokenAccounts = await solanaProvider.getParsedTokenAccountsByOwner(
  //   publicKey,
  //   {
  //     programId: TOKEN_PROGRAM_ID,
  //   }
  // );

  const options = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      token: SOLSCAN_API_KEY,
    },
    url: `https://pro-api.solscan.io/v1.0/account/tokens?account=${address}`,
  };
  const { data } = await axios.request(options);

  const tokens = await Promise.all(
    data.map(async ({ tokenAddress, tokenAmount }) => {
      const tokenData = await splTokenMetaData(tokenAddress);
      if (tokenData) {
        return {
          contractAddress: tokenAddress,
          balance: tokenAmount.uiAmount,
          metadata: {
            name: tokenData.name,
            symbol: tokenData.symbol,
            logo: tokenData.icon,
            decimals: tokenData.decimals,
          },
        };
      }
    })
  );

  // remove Helium Airdrop (HNT) token from the list
  const filteredTokens = tokens.filter(
    (token) =>
      token.contractAddress !== 'GAZdd2hYbh3cpSp8kKJvgpXQ5Bqf6WFybef7nXwKrXG2'
  );

  await setDataInRedisWithDuration(
    `splTokenDataOf${address}`,
    600, // 10 minutes
    JSON.stringify(filteredTokens)
  );

  return filteredTokens;
};

const fetchCoinDataAndCache = async () => {
  const options = {
    method: 'GET',
    headers: {
      'x-access-token': COIN_RANKING_API_KEY,
    },
    url: 'https://api.coinranking.com/v2/coins?limit=1000',
  };
  const info = await axios.request(options);
  const { coins } = info.data.data;

  await setDataInRedisWithDuration('coinData', 300, JSON.stringify(coins));
  return coins;
};

const getCoinMetaData = async () => {
  const cacheData = await getDataFromRedis('coinData');
  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    const reducecoins = parsedData.reduce((map, item) => {
      map.set(item.symbol, item);
      return map;
    }, new Map());

    return reducecoins;
  }
  const fetchdata = await fetchCoinDataAndCache();
  // reduce the tokens array to a map
  const reducecoins = fetchdata.reduce((map, item) => {
    map.set(item.symbol, item);
    return map;
  }, new Map());

  return reducecoins;
};

const tokenList = catchAsync(async (req, res) => {
  const coinMetadata = await getCoinMetaData();
  const { balanceInEth, balanceInPolygon, balanceInSolana } = await getBalance({
    ethAddress: req.body.ethAddress,
    solanaAddress: req.body.solanaAddress,
    btcAddress: req.body.btcAddress,
  });

  const nativeToken = [
    {
      balance: balanceInEth,
      symbol: 'ETH',
      color: '#000000',
      decimals: 18,
      network: 'ethereum',
    },
    {
      balance: balanceInPolygon,
      symbol: 'MATIC',
      color: '#8247e5',
      decimals: 18,
      network: 'polygon',
    },
    {
      balance: balanceInSolana,
      symbol: 'SOL',
      color: '#66F9A1',
      decimals: 9,
      network: 'solana',
    },
  ];

  const BASE_URL = `${req.protocol}://${req.get('host')}/public/crypto-icons/`;

  const nativeTokenData = nativeToken.map((token) => {
    const { symbol, color, decimals, network } = token;
    const filterCoin = coinMetadata.get(symbol);
    if (filterCoin) {
      return {
        data: { ...filterCoin, color },
        balance: token.balance,
        contractAddress: null,
        metadata: {
          decimals,
          logo: `${BASE_URL}${symbol}.png`,
        },
        network,
        tokenType: 'native',
      };
    }
    return null;
  });

  const ethTokenList = await ethToken(req.body.ethAddress);

  const ethTokenData = await Promise.all(
    ethTokenList.map(async (token) => {
      const filterCoin = coinMetadata.get(token.metadata.symbol);
      if (filterCoin) {
        const tokenObj = {
          ...token,
          metadata: {
            ...token.metadata,
            logo: `${BASE_URL}${filterCoin.symbol}.png`,
          },
          data: { ...filterCoin },
          network: 'ethereum',
          tokenType: 'erc20',
        };
        return tokenObj;
      }
    })
  );

  const polygonTokenList = await polygonToken(req.body.ethAddress);
  const polygonTokenData = await Promise.all(
    polygonTokenList.map(async (token) => {
      // if (token.metadata.symbol === 'Swop') {
      //   return {
      //     ...token,
      //     metadata: {
      //       ...token.metadata,
      //       logo: `${BASE_URL}${token.metadata.symbol}.png`,
      //     },
      //     data: { ...token.data },
      //     network: 'polygon',
      //     tokenType: 'erc20',
      //   };
      // }
      const filterCoin = coinMetadata.get(token.metadata.symbol);
      if (filterCoin) {
        const tokenObj = {
          ...token,
          metadata: {
            ...token.metadata,
            logo: `${BASE_URL}${token.metadata.symbol}.png`,
          },
          data: { ...filterCoin },
          network: 'polygon',
          tokenType: 'erc20',
        };
        return tokenObj;
      }
    })
  );
  const splTokenList = await splToken(req.body.solanaAddress);

  const splTokenData = await Promise.all(
    splTokenList.map(async (token) => {
      if (token && token.metadata) {
        const filterCoin = coinMetadata.get(token.metadata.symbol);

        if (filterCoin) {
          const tokenObj = {
            ...token,
            metadata: {
              ...token.metadata,
              logo: `${BASE_URL}${filterCoin.symbol}.png`,
            },
            data: { ...filterCoin },
            network: 'solana',
            tokenType: 'spl',
          };
          return tokenObj;
        }
      }
    })
  );

  const tokenData = [
    ...nativeTokenData.filter(Boolean),
    ...ethTokenData.filter(Boolean),
    ...polygonTokenData.filter(Boolean),
    ...splTokenData.filter(Boolean),
  ];

  // get token prices and store in redis

  const tokenPrices = await tokenData.map((item) => {
    const key = item.data.symbol;
    const value = item.data.price;
    return {
      [key]: value,
    };
  });

  await setDataInRedis('tokenPrices', tokenPrices);

  return res.status(200).send({
    message: 'success',
    result: tokenData,
    tokenPrices,
  });
});

const getCoinHistory = async (token, timeInterval) => {
  const options = {
    method: 'GET',
    headers: {
      'x-access-token': COIN_RANKING_API_KEY,
    },
    url: `https://api.coinranking.com/v2/coin/${token}/history?timePeriod=${timeInterval}`,
  };

  try {
    const response = await axios.request(options);
    return response.data;
  } catch (error) {
    console.error(error);
  }
};

const getTokenHistoricalData = catchAsync(async (req, res) => {
  const tokens = [
    'razxDUgYGNAdQ',
    'uW2tk-ILY0ii',
    'aKzUVe4Hh_CON',
    'Mtfb0obXVh59u',
  ];
  const timeIntervals = ['24h', '7d', '30d', '1y', '5y'];
  const promises = tokens.map((token) =>
    timeIntervals.map(async (timeInterval) => ({
      token,
      timeInterval,
      data: await getCoinHistory(token, timeInterval),
    }))
  );
  const flattenedPromises = [].concat(...promises);

  Promise.all(flattenedPromises)
    .then(async (results) => {
      const portfolioData = {};

      timeIntervals.forEach((interval) => {
        portfolioData[interval] = {
          percent_change: 0,
          prices: [],
        };
      });

      const getHistoryByInterval = (interval) =>
        results.filter((d) => d.timeInterval === interval);

      await timeIntervals.forEach((interval) => {
        const historyData = getHistoryByInterval(interval);

        if (historyData.length > 0 && historyData[0].data) {
          portfolioData[interval].prices = historyData[0].data.data.history.map(
            (h, i) => {
              let total = 0;
              for (
                let historyIndex = 0;
                historyIndex < historyData.length;
                historyIndex += 1
              ) {
                if (historyData[historyIndex].data)
                  total += Number(
                    historyData[historyIndex].data.data.history[i].price
                  );
              }
              return total;
            }
          );
          if (historyData.length === 1) {
            portfolioData[interval].percent_change =
              historyData[0].data.data.change;
          } else if (historyData[historyData.length - 1].data) {
            const lastIndex = historyData.length - 1;
            const lastHistoryIndex =
              historyData[lastIndex].data.data.history.length - 1;

            const dividend =
              Number(historyData[0].data.data.history[0].price) +
              Number(historyData[lastIndex].data.data.history[0].price);
            const divisor =
              Number(historyData[0].data.data.history[lastHistoryIndex].price) +
              Number(
                historyData[lastIndex].data.data.history[lastHistoryIndex].price
              );
            const numberOfPercentage = Number(dividend) / Number(divisor) - 1;
            portfolioData[interval].percent_change = numberOfPercentage;
          } else {
            portfolioData[interval].percent_change =
              historyData[0].data.data.change;
          }
        }
      });
      return res.status(200).send(portfolioData);
    })
    .catch((error) => {
      console.error(error);
    });
});

const getEthereumTransactions = async (networkType, address) => {
  const ethURL = `https://api${
    networkType === 'goerli' ? '-goerli' : ''
  }.etherscan.io/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${ETHERSCAN_API_KEY_TOKEN}`;

  const ethErc20URL = `https://api${
    networkType === 'goerli' ? '-goerli' : ''
  }.etherscan.io/api?module=account&action=tokentx&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${ETHERSCAN_API_KEY_TOKEN}`;

  try {
    const [etherTransactions, erc20TokenTransactions] = await Promise.all([
      axios.get(ethURL),
      axios.get(ethErc20URL),
    ]);

    return {
      ethTxnList: etherTransactions.data.result,
      erc20txlist: erc20TokenTransactions.data.result,
    };
  } catch (error) {
    return {
      ethTxnList: [],
      erc20txlist: [],
    };
  }
};

const getPolygonTransactions = async (networkType, address) => {
  const polygonURL = `https://api${
    networkType === 'maticmum' ? '-testnet' : ''
  }.polygonscan.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${POLYGONSCAN_API_KEY_TOKEN}`;

  const polygonErc20URL = `https://api${
    networkType === 'maticmum' ? '-testnet' : ''
  }.polygonscan.com/api?module=account&action=tokentx&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${POLYGONSCAN_API_KEY_TOKEN}`;

  try {
    const [maticTransactions, erc20TokenTransactions] = await Promise.all([
      axios.get(polygonURL),
      axios.get(polygonErc20URL),
    ]);

    return {
      polygonTxnList: maticTransactions.data.result,
      erc20PolygonTxlist: erc20TokenTransactions.data.result,
    };
  } catch (error) {
    return {
      polygonTxnList: [],
      erc20PolygonTxlist: [],
    };
  }
};

const getSolanaTransactions = async (address) => {
  const solanaConnection = new Connection(SOLANA_MAINNET_URL);
  const pubkey = new PublicKey(address);

  const txnlist = await solanaConnection.getSignaturesForAddress(pubkey, {
    limit: null,
  });

  const signatureList = txnlist.map((item) => item.signature);
  const transactionDetails = await solanaConnection.getParsedTransactions(
    signatureList
  );

  const tokenMetaData = new Map();
  const cacheData = await getDataFromRedis(`splTokenDataOf${address}`);

  if (cacheData) {
    const parsedData = JSON.parse(cacheData);

    parsedData.forEach((item) => {
      if (item && item.contractAddress) {
        tokenMetaData.set(item.contractAddress, item);
      }
    });
  }
  const solTransaction = await Promise.all(
    txnlist.map(async (item, i) => {
      const transactionInstructions =
        transactionDetails[i]?.transaction.message;
      const { accountKeys, instructions } = transactionInstructions || {};
      const { tokenAmount, amount } = instructions?.[0]?.parsed?.info || {};
      const { uiTokenAmount } =
        transactionDetails[i]?.meta.postTokenBalances[0] || {};

      const source = accountKeys?.[0]?.pubkey?.toString('hex');
      const destination = accountKeys?.[1]?.pubkey?.toString('hex');
      const amountValue =
        tokenAmount?.amount || amount || uiTokenAmount?.amount;
      const transactionFee = transactionDetails[i]?.meta?.fee;

      const mint = transactionDetails[i]?.meta.postTokenBalances[0]?.mint;
      if (mint) {
        const tokenInfo = tokenMetaData.get(mint);
        if (!tokenInfo) {
          const data = await splTokenMetaData(mint);
          if (data) {
            tokenMetaData.set(mint, data);
          }
        }

        const metaInfo = tokenMetaData.get(mint);

        const tokenName = metaInfo?.name;
        const tokenSymbol = metaInfo?.symbol;
        const decimalsValue = metaInfo?.decimals;
        if (tokenName && tokenSymbol && decimalsValue) {
          const transaction = {
            blockNumber: item.slot.toString(),
            timeStamp: item.blockTime.toString(),
            hash: item.signature,
            nonce: '0',
            blockHash: '',
            transactionIndex: '0',
            from: source,
            to: destination,
            value: amountValue?.toString() || '',
            gas: '0',
            gasPrice: transactionFee?.toString() || '',
            isError: '0',
            txreceipt_status: item.confirmationStatus,
            input: '',
            contractAddress: '',
            cumulativeGasUsed: '',
            gasUsed: '1',
            confirmations: '',
            methodId: '0x',
            functionName: '',
            tokenDecimal: decimalsValue?.toString() || '',
            tokenName,
            tokenSymbol,
            network: 'solana',
          };

          return transaction;
        }
      }
    })
  );

  return solTransaction.filter(Boolean);
};

const transactionsList = catchAsync(async (req, res) => {
  const [providerObj, polygonProviderObj, solTransaction, tokenPriceCache] =
    await Promise.all([
      ethProvider._networkPromise,
      polygonProvider._networkPromise,
      getSolanaTransactions(req.body.solanaAddress),
      getDataFromRedis('tokenPrices'),
    ]);

  const networkType = providerObj.name;
  const polygonNetworkType = polygonProviderObj.name;
  const priceData = JSON.parse(tokenPriceCache);

  const { erc20txlist, ethTxnList } = await getEthereumTransactions(
    networkType,
    req.body.ethAddress
  );
  const { polygonTxnList, erc20PolygonTxlist } = await getPolygonTransactions(
    polygonNetworkType,
    req.body.ethAddress
  );

  const ethereumTxList = [...erc20txlist, ...ethTxnList];
  const polygonTxList = [...erc20PolygonTxlist, ...polygonTxnList];

  const ethereumTxListWithNetwork = ethereumTxList.map((item) => ({
    ...item,
    network: 'ethereum',
  }));
  const polygonTxListWithNetwork = polygonTxList.map((item) => ({
    ...item,
    network: 'polygon',
  }));

  const txnList = [
    ...ethereumTxListWithNetwork,
    ...polygonTxListWithNetwork,
    ...solTransaction,
  ];

  const uniqueArr = txnList.filter(
    (item, index, self) => index === self.findIndex((t) => t.hash === item.hash)
  );

  const networkSymbols = {
    ethereum: 'ETH',
    polygon: 'MATIC',
    solana: 'SOL',
  };

  const itemWithPrices = await Promise.all(
    uniqueArr.map(async (item) => {
      const tokenSymbol =
        item.tokenSymbol || networkSymbols[item.network] || null;

      const tokenObj = priceData.find((obj) =>
        Object.prototype.hasOwnProperty.call(obj, tokenSymbol)
      );

      if (tokenObj) {
        const tokenValue = tokenObj[tokenSymbol];
        const tokenDecimal = item.tokenDecimal
          ? 10 ** Number(item.tokenDecimal)
          : 10 ** 18;
        const tokenAmount = Number(item.value) / tokenDecimal;
        const tokenPrice = tokenAmount * Number(tokenValue);
        return { ...item, tokenPrice, value: tokenAmount };
      }

      return { ...item, tokenPrice: null, value: Number(item.value) };
    })
  );

  const sortedItemList = itemWithPrices.sort(
    (txn1, txn2) => parseInt(txn2.timeStamp, 10) - parseInt(txn1.timeStamp, 10)
  );

  const filteredList = sortedItemList.filter(
    (item) => item.value > 0 && item.tokenPrice !== null
  );

  return res.status(200).send({
    message: 'success',
    result: filteredList,
  });
});

const nftList = catchAsync(async (req, res) => {
  const { address } = req.params;

  const baseURL = [ETHEREUM_MAINNET_URL, POLYGON_MAINNET_URL];

  const getNFts = await Promise.all(
    baseURL.map(async (network) => {
      const url = `${network}/getNFTs/?owner=${address}`;

      const config = {
        method: 'get',
        url,
      };

      const response = await axios(config);
      const result = response.data;
      return result;
    })
  );

  const nftLists = getNFts.reduce((acc, obj) => {
    if (obj.ownedNfts.length > 0) {
      return obj.ownedNfts;
    }
    return acc;
  }, []);

  return res.status(200).send({
    message: 'success',
    result: nftLists,
  });
});

const checkValidPhrase = catchAsync(async (req, res) => {
  const mnemonic = req.body.phrase;
  if (bip39.validateMnemonic(mnemonic))
    return res.status(200).send({
      message: 'success',
      isValid: true,
    });
  return res.status(400).send({
    message: 'failed',
    isValid: false,
  });
});

const sendNFT = catchAsync(async (req, res) => {
  const {
    contractAddress,
    privateKey,
    senderAddress,
    receiverAddress,
    tokenId,
    tokenType,
  } = req.body;

  const abi = tokenType === 'ERC1155' ? erc1155Abi : erc721Abi;

  const signer = new ethers.Wallet(privateKey, ethProvider);

  const contract = new ethers.Contract(contractAddress, abi, signer);

  let balance = 0;
  if (tokenType === 'ERC1155') {
    balance = await contract.balanceOf(senderAddress, tokenId);
    if (balance > 0) {
      contract
        .safeTransferFrom(senderAddress, receiverAddress, tokenId)
        .then((transactions) =>
          res.status(200).send({
            result: transactions,
          })
        );
    }
  } else {
    balance = await contract.balanceOf(senderAddress);
    if (balance > 0) {
      contract
        .transferFrom(senderAddress, receiverAddress, tokenId)
        .then((transactions) =>
          res.status(200).send({
            result: transactions,
          })
        );
    }
  }
});

const blockchainAddresses = catchAsync(async (req, res) => {
  const { mnemonic, walletIndex } = req.body;
  const btc = await bitcoinAddress(mnemonic, walletIndex);
  const btcCash = await bitcoinCashAddress(mnemonic, walletIndex);
  const sol = await getSolanaAddress(mnemonic, walletIndex);
  const ltc = await liteCoinAddress(mnemonic, walletIndex);

  return res.status(200).send({
    btc,
    btcCash,
    solana: sol.address,
    ltc,
  });
});

module.exports = {
  createWallet,
  storeWallet,
  checkUsername,
  checkUsernameWithAddress,
  checkAddressWithUserName,
  checkValidPhrase,
  encrypt,
  decrypt,
  getWalletFromMnemonic,
  sendToken,
  calculateGasFee,
  fetchWalletData,
  tokenList,
  transactionsList,
  nftList,
  sendNFT,
  getBalanceApi,
  blockchainAddresses,
  getTokenHistoricalData,
};
