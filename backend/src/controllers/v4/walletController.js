const { v4: uuidv4 } = require('uuid');

const {
  getOrCreateAssociatedTokenAccount,
  transfer,
  TOKEN_PROGRAM_ID,
} = require('@solana/spl-token');
const { ethers } = require('ethers');
const axios = require('axios');
const CryptoJS = require('crypto-js');
const {
  Keypair,
  PublicKey,
  Connection,
  clusterApiUrl,
} = require('@solana/web3.js');
const { Metaplex, bundlrStorage } = require('@metaplex-foundation/js');
const { TipLink } = require('@tiplink/api');

const SOLANA_NETWORK = 'mainnet-beta';

const {
  sendETH,
  sendMatic,
  sendSolana,
  sendSplTokens,
  sendEthTokens,
  sendMaticTokens,
} = require('../../helper/wallet/tokenTransfer');

const { ethereum, polygon, solana, base } = require('../../utils/provider');

const erc1155Abi = require('../../utils/erc1155Abi');
const erc721Abi = require('../../utils/erc721Abi');
const {
  getSolBalance,
  getEthBalance,
  getPolygonBalance,
} = require('../../helper/wallet/balance');

const {
  bitcoinAddress,
  getSolanaAddress,
} = require('../../helper/wallet/address');

const catchAsync = require('../../utils/catchAsync');
const { AppError } = require('../../utils/appError');
const {
  encryptMessage,
  decryptMessage,
  randomNumber,
} = require('../../utils/string');
const {
  etherGasFee,
  polygonGasFee,
  solanaGasFee,
} = require('../../helper/wallet/gasFees');

const {
  getSolanaNFTs,
  getEthereumNFTs,
  getPolygonNFTs,
  getNFTCollection,
} = require('../../helper/wallet/nftCollection');

const ethProvider = ethereum;
const polygonProvider = polygon;
const solanaProvider = solana;
const baseProvider = base;

const {
  ETHEREUM_MAINNET_URL,
  POLYGON_MAINNET_URL,
  ENS_GATEWAY_URL,
  ENS_DOMAIN,
} = require('../../config');

const createXmtpClient = require('../../utils/xmtpSetup');

const { mintNFTOnSolana } = require('../../helper/wallet/nft');

const {
  createEthereumMint,
  createMintWithTipLink,
  createCampaignAndDispenser,
} = require('../../helper/wallet/tiplink');
const { getMicrositeByEns } = require('../../helper/wallet/microsite');

const getBalance = async (address) => {
  const { ethAddress, solanaAddress } = address;
  try {
    const [etherBalance, polygonBalance, baseBalance, solanaBalance] =
      await Promise.all([
        ethProvider.getBalance(ethAddress),
        polygonProvider.getBalance(ethAddress),
        baseProvider.getBalance(ethAddress),
        solanaProvider.getBalance(new PublicKey(solanaAddress)),
      ]);

    const balanceInEth = ethers.utils.formatEther(etherBalance);
    const balanceInPolygon = ethers.utils.formatEther(polygonBalance);
    const balanceInBase = ethers.utils.formatEther(baseBalance);
    const balanceInSolana = solanaBalance / 1000000000;

    return {
      balanceInEth: Number(balanceInEth),
      balanceInPolygon: Number(balanceInPolygon),
      balanceInBase: Number(balanceInBase),
      balanceInSolana: Number(balanceInSolana),
    };
  } catch (error) {
    return {
      balanceInEth: 0,
      balanceInPolygon: 0,
      balanceInSolana: 0,
    };
  }
};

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
  if (balanceInEth < Number(gasFeeInEther)) {
    return false;
  }
  if (tokenType === 'native') {
    const totalAmount = Number(gasFeeInEther) + Number(tokenAmount);
    if (balanceInEth < Number(totalAmount)) {
      return false;
    }
    const txObj = await sendETH({ privateKey, receiverAddress, tokenAmount });

    return { transaction_hash: txObj?.hash, balanceInEth };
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

  if (balanceInPolygon < Number(gasFeeInMatic)) {
    return false;
  }
  if (tokenType === 'native') {
    if (balanceInPolygon < Number(gasFeeInMatic) + Number(tokenAmount)) {
      return false;
    }
    const txObj = await sendMatic({
      privateKey,
      receiverAddress,
      tokenAmount,
      senderAddress,
    });
    return {
      transaction_hash: txObj?.hash,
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
  message,
  isRedeem,
}) => {
  const priorityLevel = 'High'; // Choose between "Min", "Low", "Medium", "High", "VeryHigh", "UnsafeMax"
  const gasFeeInSol = await solanaGasFee();
  if (balanceInSolana < gasFeeInSol) {
    return false;
  }

  if (tokenType === 'native') {
    const totalSolAmount = gasFeeInSol + Number(tokenAmount);

    if (balanceInSolana < totalSolAmount) {
      return false;
    }
    const hash = await sendSolana({
      solanaPrivateKey,
      receiverAddress,
      tokenAmount,
      message,
      isRedeem,
      priorityLevel,
    });

    return {
      transaction_hash: hash.signature ? hash.signature : hash,
      balanceInSolana: balanceInSolana - totalSolAmount,
    };
  }

  const txObj = await sendSplTokens({
    solanaPrivateKey,
    receiverAddress,
    tokenAmount,
    decimals,
    contractAddress,
    message,
    isRedeem,
    priorityLevel,
  });
  return {
    transaction_hash: txObj.signature ? txObj.signature : txObj,
    balanceInSolana: balanceInSolana - gasFeeInSol,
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
    isRedeem,
  } = req.body;

  const { balanceInEth, balanceInPolygon, balanceInSolana } = await getBalance({
    ethAddress,
    solanaAddress,
    btcAddress,
  });

  const ethPrivateKey = await decryptMessage(privateKey);
  const solPrivateKey = await decryptMessage(solanaPrivateKey);
  if (isRedeem && network === 'solana') {
    const destinationTipLink = await TipLink.create();
    const message = await encryptMessage(destinationTipLink.url.hash);
    const isValidAddress = PublicKey.isOnCurve(
      destinationTipLink.keypair.publicKey
    );
    if (!isValidAddress) {
      return next(new AppError(`Invalid address`, 400));
    }

    // encrypt the tiplink url hash in the message

    const txResult = await sendSolanaToken({
      tokenType,
      balanceInSolana,
      tokenAmount,
      solanaPrivateKey: solPrivateKey,
      receiverAddress: destinationTipLink.keypair.publicKey.toString(),
      decimals,
      contractAddress,
      message,
      isRedeem,
    });
    if (!txResult) {
      return res
        .status(400)
        .json({ message: 'Insufficient balance to cover gas fee' });
    }
    return res.status(200).json({
      redeem_link: destinationTipLink.url.href,
      txResult,
    });
  }
  try {
    let txResult;

    switch (network) {
      case 'ethereum':
        txResult = await sendTokensInEthereumNetwork({
          tokenType,
          tokenAmount,
          balanceInEth,
          privateKey: ethPrivateKey,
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
          privateKey: ethPrivateKey,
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
          solanaPrivateKey: solPrivateKey,
          receiverAddress,
          decimals,
          contractAddress,
          message: '',
          isRedeem,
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
    console.log('🚀 ~ sendToken ~ error:', error);
    return res.status(500).json({ message: 'Transaction failed' });
  }
});

const sendNFT = catchAsync(async (req, res) => {
  try {
    const {
      contractAddress,
      privateKey,
      ethAddress,
      solanaAddress,
      receiverAddress,
      solanaPrivateKey,
      tokenId,
      tokenType,
      network,
    } = req.body;
    console.log('req.body', req.body);
    const ethPrivateKey = await decryptMessage(privateKey);

    const solPrivateKey = await decryptMessage(solanaPrivateKey);

    if (network === 'solana') {
      const balanceInSOL = await getSolBalance(solanaAddress);
      const gasFeeInSol = await solanaGasFee();

      if (balanceInSOL < gasFeeInSol) {
        return res.status(400).json({ message: 'Insufficient balance' });
      }

      const connection = solanaProvider;
      const toWallet = new PublicKey(receiverAddress);
      const mint = new PublicKey(contractAddress);

      const fromKeyPair = Keypair.fromSecretKey(
        Buffer.from(solPrivateKey, 'hex')
      );

      const sourceAccount = await getOrCreateAssociatedTokenAccount(
        connection,
        fromKeyPair,
        mint,
        fromKeyPair.publicKey
      );

      const destinationAccount = await getOrCreateAssociatedTokenAccount(
        connection,
        fromKeyPair,
        mint,
        toWallet
      );

      const signature = await transfer(
        connection,
        fromKeyPair,
        sourceAccount.address,
        destinationAccount.address,
        fromKeyPair.publicKey,
        1
      );

      return res.status(200).json({ result: signature });
    }
    if (network === 'ethereum') {
      const ethBalance = await getEthBalance(ethAddress);
      const gasFeeInEther = await etherGasFee(tokenType);
      if (ethBalance < Number(gasFeeInEther)) {
        return res
          .status(400)
          .json({ message: 'Insufficient balance to cover gas fees' });
      }
    }

    if (network === 'polygon') {
      const polygonBalance = await getPolygonBalance(ethAddress);
      const gasFeeInMatic = await polygonGasFee(tokenType);
      if (polygonBalance < Number(gasFeeInMatic)) {
        return res
          .status(400)
          .json({ message: 'Insufficient balance to cover gas fees' });
      }
    }

    const abi = tokenType === 'ERC1155' ? erc1155Abi : erc721Abi;

    const provider = network === 'ethereum' ? ethProvider : polygonProvider;

    const signer = new ethers.Wallet(ethPrivateKey, provider);

    const contract = new ethers.Contract(contractAddress, abi, signer);
    let balance;
    if (tokenType === 'ERC1155') {
      balance = await contract.balanceOf(ethAddress, tokenId);
    } else {
      balance = await contract.balanceOf(ethAddress);
    }

    if (balance <= 0) {
      return res.status(500).send({ message: 'Insufficient balance' });
    }

    if (tokenType === 'ERC1155') {
      contract
        .safeTransferFrom(ethAddress, receiverAddress, tokenId)
        .then((transactions) =>
          res.status(200).send({
            result: transactions,
          })
        );
    } else {
      let maxFeePerGas = ethers.BigNumber.from(40000000000); // fallback to 40 gwei
      let maxPriorityFeePerGas = ethers.BigNumber.from(40000000000); // fallback to 40 gwei

      try {
        const { data } = await axios({
          method: 'get',
          url: 'https://gasstation-mainnet.matic.network/v2',
        });
        maxFeePerGas = ethers.utils.parseUnits(
          `${Math.ceil(data.fast.maxFee)}`,
          'gwei'
        );
        maxPriorityFeePerGas = ethers.utils.parseUnits(
          `${Math.ceil(data.fast.maxPriorityFee)}`,
          'gwei'
        );
      } catch {
        // ignore
      }
      // Construct transaction object with gas fee parameters
      const txObject = {
        from: ethAddress,
        to: contractAddress,
        value: '0x0',
        gasLimit: 210000, // Set gas limit
        maxPriorityFeePerGas, // Set maxPriorityFeePerGas
        maxFeePerGas, // Set maxFeePerGas
        data: contract.interface.encodeFunctionData('transferFrom', [
          ethAddress,
          receiverAddress,
          tokenId,
        ]),
      };

      const tx = await signer.sendTransaction(txObject);

      // Monitor transaction confirmation (optional)
      // await new Promise((resolve, reject) => {
      //   const interval = setInterval(() => {
      //     provider
      //       .getTransactionReceipt(tx.hash)
      //       .then((receipt) => {
      //         if (receipt) {
      //           clearInterval(interval);
      //           console.log('Transaction confirmed:', receipt);
      //           resolve();
      //         }
      //       })
      //       .catch((error) => {
      //         clearInterval(interval);
      //         console.error('Transaction failed:', error);
      //         reject(error);
      //       });
      //   }, 5000); // Check every 5 seconds
      // });
      return res.status(200).send({
        result: tx.hash,
      });

      // contract
      //   .transferFrom(ethAddress, receiverAddress, tokenId)
      //   .then((transactions) =>
      //     res.status(200).send({
      //       result: transactions,
      //     })
      //   );
      // const tx = await contract['safeTransferFrom(address,address,uint256)'](
      //   ethAddress,
      //   receiverAddress,
      //   tokenId
      // );
      // return res.status(200).send({
      //   result: tx.hash,
      // });
    }
  } catch (error) {
    console.error(error.message);
    const errorMessage = 'Transaction failed';
    return res.status(500).json({ message: errorMessage });
  }
});

const setEns = catchAsync(async (req, res) => {
  const { ensName, address, avatar, privateKey, solanaAddress } = req.body;
  const ethPrivateKey = await decryptMessage(privateKey);
  const debouncedName = ensName.toLowerCase();
  const signer = new ethers.Wallet(ethPrivateKey, ethProvider);
  const variablesMessage = `Set ${debouncedName}.${ENS_DOMAIN} to ${address}`;
  // Sign the message
  const signature = await signer.signMessage(variablesMessage);

  const requestBody = {
    name: `${debouncedName}.${ENS_DOMAIN}`,
    owner: address,
    addresses: { 60: address, 501: solanaAddress },
    texts: {
      avatar,
    },
    signature: {
      hash: signature,
      message: variablesMessage,
    },
  };

  const apiUrl = `${ENS_GATEWAY_URL}/set`;

  try {
    await axios.post(apiUrl, JSON.stringify(requestBody), {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    return res.status(200).json({ ensData: requestBody });
  } catch (error) {
    // Check if the error indicates that the ENS name already exists
    if (error.response && error.response.data.error === 'Name already taken') {
      return res.status(409).json({ message: 'ENS name already exists' });
    }
    return res.status(500).json({ message: 'Something went wrong' });
  }
});

const checkEnsName = catchAsync(async (req, res) => {
  const { ensName } = req.params;

  if (
    typeof ensName !== 'string' ||
    ensName === '' ||
    !ensName.match(/^[a-z0-9-]+$/i) ||
    ensName.length < 3 ||
    ensName.length > 10
  ) {
    return res.status(400).json({ message: 'Invalid ENS name' });
  }
  const apiUrl = `${ENS_GATEWAY_URL}/get/${ensName}.${ENS_DOMAIN}`;

  try {
    const response = await axios.get(apiUrl);
    if (response.data.owner) {
      return res
        .status(200)
        .json({ state: 'failed', message: 'Name already exists' });
    }
    throw new Error('ENS not found');
  } catch (error) {
    return res.status(200).json({ state: 'success', message: 'ENS not found' });
  }
});

const getEnsName = catchAsync(async (req, res) => {
  const { address } = req.params;

  if (!address) {
    return res.status(400).json({ message: 'Invalid address' });
  }

  const apiUrl = `${ENS_GATEWAY_URL}/names/${address}`;

  try {
    const response = await axios.get(apiUrl);
    return res.status(200).json(response.data);
  } catch (error) {
    return res.status(404).json({ message: 'Name not found' });
  }
});

const isValidEnsName = (ensName) =>
  typeof ensName === 'string' &&
  ensName !== '' &&
  ensName.length >= 3 &&
  ensName.length <= 25;

const getEnsData = async (url) => {
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    return null;
  }
};

const constructApiUrl = (ensName, domain) =>
  domain
    ? `${ENS_GATEWAY_URL}/get/${ensName}.${domain}`
    : `${ENS_GATEWAY_URL}/get/${ensName}`;

const getEnsAddress = catchAsync(async (req, res) => {
  const { ensName } = req.params;

  if (!isValidEnsName(ensName)) {
    return res.status(400).json({ message: 'Invalid ENS name' });
  }

  const apiUrl1 = constructApiUrl(ensName);
  const apiUrl2 = constructApiUrl(ensName, ENS_DOMAIN);

  const response1 = await getEnsData(apiUrl1);
  const response2 = response1 || (await getEnsData(apiUrl2));

  if (response2) {
    const ens = response2.name;
    const domainOwner = await getMicrositeByEns(ens);
    return res.status(200).json({ ...response2, domainOwner });
  }

  return res.status(404).json({ message: 'Name not found' });
});

const createEns = async ({
  ethAddress,
  solanaAddress,
  privateKey,
  ensName,
  avatar,
}) => {
  const debouncedName = ensName.toLowerCase();
  const signer = new ethers.Wallet(privateKey, ethProvider);
  const variablesMessage = `Set ${debouncedName}.${ENS_DOMAIN} to ${ethAddress}`;
  // Sign the message
  const signature = await signer.signMessage(variablesMessage);

  const requestBody = {
    name: `${debouncedName}.${ENS_DOMAIN}`,
    owner: ethAddress,
    addresses: { 60: ethAddress, 501: solanaAddress },
    texts: {
      avatar,
    },
    signature: {
      hash: signature,
      message: variablesMessage,
    },
  };

  const apiUrl = `${ENS_GATEWAY_URL}/set`;

  try {
    const response = await axios.post(apiUrl, JSON.stringify(requestBody), {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    return response.data;
  } catch (error) {
    return false;
  }
};

const createWallet = catchAsync(async (req, res) => {
  try {
    const wallet = ethers.Wallet.createRandom();

    const avatarNum = randomNumber(1, 41);
    const walletAccounts = [
      {
        address: wallet.address,
        name: '',
        nodeNumber: 0,
        avatarNum,
      },
    ];
    if (wallet) {
      const sol = await getSolanaAddress(wallet.mnemonic.phrase, 0);

      const createEnsDomain = await createEns({
        ethAddress: wallet.address,
        solanaAddress: sol.address,
        privateKey: wallet.privateKey,
        ensName: req.params.ensName,
        avatar: ``,
      });

      const ensName = createEnsDomain
        ? `${req.params.ensName}.${ENS_DOMAIN}`
        : '';

      // XMTP initiation for the newly created wallet
      const initContent = 'Hi!';
      const initTo = '0x16ebc062A049631074257a1d0c62E1Ed5BCFB1b3';
      const { privateKey } = wallet;

      try {
        const client = await createXmtpClient(privateKey);
        const initConversation = await client.conversations.newConversation(
          initTo
        );
        await initConversation.send(initContent);
      } catch (error) {
        console.log(error);
      }

      console.log(`This is init's content: ${initContent}`);
      console.log(`This is init's to: ${initTo}`);

      // Send welcome message to the new wallet itself
      const welcomeContent = {
        text: 'Welcome to SWOP!',
        id: uuidv4(),
      };
      //{ text: 'Hi', id: '9d46079b-7b6e-4cf7-8597-f1b7ec0c5ea6' }
      const welcomeFromPrivateKey =
        '0xfce9b6c131b2995abbc8dda4eecdb84372850525d2f8b6b0bbc9e9ba78a063d3'; // Private key of an existing XMTP-enabled wallet

      try {
        const client = await createXmtpClient(welcomeFromPrivateKey);
        const welcomeConversation = await client.conversations.newConversation(
          wallet.address
        );
        await welcomeConversation.send(welcomeContent);
      } catch (error) {
        console.log(error);
      }

      console.log(`Welcome message sent: ${welcomeContent}`);
      console.log(`To: ${wallet.address}`);

      let ensData;
      const apiUrl = `${ENS_GATEWAY_URL}/names/${wallet.address}`;
      const response = await axios.get(apiUrl);
      if (
        response.data.length > 0 &&
        response.data[0].owner === wallet.address
      ) {
        ensData = response.data[0];
      }

      return res.status(200).send({
        state: 'success',
        activeWalletObject: wallet,
        walletAddress: wallet.address,
        activeNetwork: 'ethereum',
        walletAccounts,
        mnemonic: wallet.mnemonic.phrase,
        privateKey: await encryptMessage(wallet.privateKey),
        solanaPrivateKey: await encryptMessage(sol.privateKey),
        solanaAddress: sol.address,
        balanceInPolygon: 0,
        balanceInSolana: 0,
        ensName,
        ensData,
      });
    }
  } catch (err) {
    return res
      .status(400)
      .send({ state: 'failed', message: 'Create wallet error' });
  }
});

const getWalletFromMnemonic = catchAsync(async (req, res) => {
  try {
    // eslint-disable-next-line no-shadow
    const wallet = ethers.Wallet.fromMnemonic(
      req.body.phrase,
      `m/44'/60'/0'/0/0`
    );
    const walletAddress = wallet.address;
    const avatarNum = randomNumber(1, 41);
    const sol = await getSolanaAddress(req.body.phrase, 0);
    const btc = await bitcoinAddress(req.body.phrase, 0);
    const { balanceInEth, balanceInPolygon, balanceInSolana } =
      await getBalance({
        ethAddress: walletAddress,
        solanaAddress: sol.address,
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

    // check this wallet's has ens domain

    const apiUrl = `${ENS_GATEWAY_URL}/names/${walletAddress}`;
    const response = await axios.get(apiUrl);
    if (response.data.length > 0 && response.data[0].owner === walletAddress) {
      const ensData = response.data[0];
      return res.status(200).send({
        state: 'success',
        mnemonic: req.body.phrase,
        activeWalletObject: JSON.stringify(wallet),
        privateKey: await encryptMessage(wallet.privateKey),
        solanaPrivateKey: await encryptMessage(sol.privateKey),
        walletAddress,
        activeNetwork: 'ethereum',
        walletAccounts,
        balanceInEth,
        balanceInPolygon,
        balanceInSolana,
        btcAddress: btc,
        solanaAddress: sol.address,
        ensData,
      });
    }

    return res.status(200).send({
      state: 'success',
      mnemonic: req.body.phrase,
      activeWalletObject: JSON.stringify(wallet),
      privateKey: await encryptMessage(wallet.privateKey),
      solanaPrivateKey: await encryptMessage(sol.privateKey),
      walletAddress,
      activeNetwork: 'ethereum',
      walletAccounts,
      balanceInEth,
      balanceInPolygon,
      balanceInSolana,
      btcAddress: btc,
      solanaAddress: sol.address,
    });
  } catch (err) {
    return res.status(400).send({
      state: 'failed',
      message: err.reason,
    });
  }
});

const fetchERC20TokenBalance = async ({ address }) => {
  const fetchTokenBalances = async (url, data) => {
    const options = {
      method: 'post',
      url,
      headers: {
        'Content-Type': 'application/json',
      },
      data,
    };

    const response = await axios.request(options);
    const { result } = response.data;
    return result.tokenBalances;
  };

  const filterNonZeroBalances = (tokenBalances) =>
    tokenBalances.filter(
      (token) =>
        token.tokenBalance !==
        '0x0000000000000000000000000000000000000000000000000000000000000000'
    );

  const data = JSON.stringify({
    jsonrpc: '2.0',
    method: 'alchemy_getTokenBalances',
    headers: {
      'Content-Type': 'application/json',
    },
    params: [`${address}`],
    id: 42,
  });

  try {
    const [etherBalances, polygonBalances] = await Promise.all([
      fetchTokenBalances(ETHEREUM_MAINNET_URL || '', data),
      fetchTokenBalances(POLYGON_MAINNET_URL || '', data),
    ]);
    const nonZeroETHERC20Balances = filterNonZeroBalances(etherBalances);
    const nonZeroPolygonERC20Balances = filterNonZeroBalances(polygonBalances);

    return {
      ethERC20Balances: nonZeroETHERC20Balances,
      polygonERC20Balances: nonZeroPolygonERC20Balances,
    };
  } catch (error) {
    return {
      ethERC20Balances: [],
      polygonERC20Balances: [],
    };
  }
};

const fetchWalletData = catchAsync(async (req, res) => {
  const walletIndex = req.body.activeWalletNodeNumber;
  const wallet = ethers.Wallet.fromMnemonic(
    req.body.phrase,
    `m/44'/60'/0'/0/${walletIndex}`
  );
  const mnemonic = req.body.phrase;

  const solAddress = await getSolanaAddress(mnemonic, walletIndex);
  const walletAddress = wallet.address;
  const btc = await bitcoinAddress(mnemonic, walletIndex);

  const [
    { balanceInEth, balanceInPolygon, balanceInBase, balanceInSolana },
    { ethERC20Balances, polygonERC20Balances },
    tokenAccounts,
  ] = await Promise.all([
    getBalance({
      ethAddress: walletAddress,
      solanaAddress: solAddress.address,
      btcAddress: btc ?? '',
    }),
    fetchERC20TokenBalance({
      address: walletAddress,
    }),
    solanaProvider.getParsedTokenAccountsByOwner(
      new PublicKey(solAddress.address),
      {
        programId: TOKEN_PROGRAM_ID,
      }
    ),
  ]);

  const haveBalance =
    balanceInEth > 0 ||
    balanceInPolygon > 0 ||
    balanceInSolana > 0 ||
    ethERC20Balances.length > 0 ||
    polygonERC20Balances.length > 0 ||
    tokenAccounts.value.length > 0;

  const apiUrl = `${ENS_GATEWAY_URL}/names/${walletAddress}`;
  const response = await axios.get(apiUrl);
  if (response.data.length > 0 && response.data[0].owner === walletAddress) {
    const ensData = response.data[0];
    return res.status(200).send({
      mnemonic,
      activeWalletObject: wallet,
      privateKey: await encryptMessage(wallet.privateKey),
      solanaPrivateKey: await encryptMessage(solAddress.privateKey),
      walletAddress,
      balanceInEth,
      balanceInBase,
      balanceInPolygon,
      balanceInSolana,
      haveBalance,
      btcAddress: btc,
      solanaAddress: solAddress.address,
      ensData,
    });
  }

  return res.status(200).send({
    mnemonic,
    activeWalletObject: wallet,
    privateKey: await encryptMessage(wallet.privateKey),
    solanaPrivateKey: await encryptMessage(solAddress.privateKey),
    walletAddress,
    balanceInEth,
    balanceInPolygon,
    balanceInBase,
    balanceInSolana,
    haveBalance,
    btcAddress: btc,
    solanaAddress: solAddress.address,
  });
});

// const sendNFT = catchAsync(
//   async (req: Request, res: Response, next: NextFunction) => {
//     try {
//       const {
//         contractAddress,
//         privateKey,
//         ethAddress,
//         solanaAddress,
//         receiverAddress,
//         solanaPrivateKey,
//         tokenId,
//         tokenType,
//         network,
//       } = req.body;

//       if (network === 'solana') {
//         const balanceInSOL = await getNativeTokenBalance(solanaAddress, 'sol');
//         const gasFeeInSol = await solanaGasFee();

//         if (balanceInSOL < gasFeeInSol) {
//           return res.status(400).json({ message: 'Insufficient balance' });
//         }

//         const connection = solanaProvider;
//         const toWallet = new PublicKey(receiverAddress);
//         const mint = new PublicKey(contractAddress);

//         const fromKeyPair = Keypair.fromSecretKey(
//           Buffer.from(solanaPrivateKey, 'hex')
//         );

//         const sourceAccount = await getOrCreateAssociatedTokenAccount(
//           connection,
//           fromKeyPair,
//           mint,
//           fromKeyPair.publicKey
//         );

//         const destinationAccount = await getOrCreateAssociatedTokenAccount(
//           connection,
//           fromKeyPair,
//           mint,
//           toWallet
//         );

//         const signature = await transfer(
//           connection,
//           fromKeyPair,
//           sourceAccount.address,
//           destinationAccount.address,
//           fromKeyPair.publicKey,
//           1
//         );

//         return res.status(200).json({ result: signature });
//       } else {
//         const gasFee = await getGasFee(network, tokenType);
//         const balance = await getNativeTokenBalance(
//           ethAddress,
//           network === 'ethereum' ? 'eth' : 'matic'
//         );
//         if (balance < Number(gasFee)) {
//           return next(
//             new AppError('Insufficient balance to cover gas fee', 402)
//           );
//         }

//         const abi = tokenType === 'ERC1155' ? erc1155Abi : erc721Abi;

//         const provider = network === 'ethereum' ? ethProvider : polygonProvider;

//         const signer = new ethers.Wallet(privateKey, provider);

//         const contract = new ethers.Contract(contractAddress, abi, signer);

//         const tokenBalance = await (tokenType === 'ERC1155'
//           ? contract.balanceOf(ethAddress, tokenId)
//           : contract.balanceOf(ethAddress));

//         if (tokenBalance <= 0) {
//           return next(new AppError(`Insufficient balance`, 402));
//         }

//         if (tokenType === 'ERC1155') {
//           contract
//             .safeTransferFrom(ethAddress, receiverAddress, tokenId)
//             .then((transactions: any) =>
//               res.status(200).send({
//                 result: transactions,
//               })
//             );
//         } else {
//           contract
//             .transferFrom(ethAddress, receiverAddress, tokenId)
//             .then((transactions: any) =>
//               res.status(200).send({
//                 result: transactions,
//               })
//             );
//         }
//       }
//     } catch (error: any) {
//       console.error(error);
//       let errorMessage = 'Transaction failed';
//       return res.status(500).json({ message: error.message || errorMessage });
//     }
//   }
// );

const nftList = catchAsync(async (req, res) => {
  const { address = '', solanaAddress = '' } = req.params;

  // Arrays to store the promises for fetching NFTs
  const fetchPromises = [];
  const collectionPromises = [];

  // Fetch Ethereum and Polygon NFTs if address is provided
  if (address) {
    const ethPromise = getEthereumNFTs(address);
    const polPromise = getPolygonNFTs(address);

    fetchPromises.push(ethPromise, polPromise);
  }

  // Fetch Solana NFTs if solanaAddress is provided
  if (solanaAddress) {
    const solPromise = getSolanaNFTs(solanaAddress);
    fetchPromises.push(solPromise);
  }

  // Wait for all fetch promises to resolve
  const results = await Promise.all(fetchPromises);
  const [ethNft = [], polNft = [], solNft = []] = results;

  // Add to collection promises if data is available
  if (ethNft.length) collectionPromises.push(getNFTCollection(ethNft));
  if (polNft.length) collectionPromises.push(getNFTCollection(polNft));
  if (solNft.length) collectionPromises.push(getNFTCollection(solNft));

  // Wait for all collection promises to resolve
  const collections = await Promise.all(collectionPromises);
  const [ethNftCollection = [], polNftCollection = [], solNftCollection = []] =
    collections;

  // Combine all NFTs
  const nfts = [...ethNft, ...polNft, ...solNft];
  const filterNfts = nfts.map((item) => {
    const { collection, ...rest } = item;
    return rest;
  });

  // Combine all NFT collections
  const nftsCollection = [
    ...ethNftCollection,
    ...polNftCollection,
    ...solNftCollection,
  ];

  return res.status(200).send({
    message: 'success',
    result: {
      nftList: filterNfts,
      nftCollection: nftsCollection,
    },
  });
});

const decryptKey = catchAsync(async (req, res) => {
  const { key } = req.body;
  const decryptedKey = await decryptMessage(key);
  return res.status(200).json({ decryptedKey });
});

const redeemToken = catchAsync(async (req, res) => {
  const {
    redeemType,
    privateKey,
    mintName,
    symbol,
    description,
    mintLimit,
    imageUrl,
    clientName,
    contractAddress, // Only required for Ethereum
    useTipLink = true, // Default value set to true
    mintAddress,
    amount,
    decimals,
  } = req.body;

  try {
    let result;

    if (redeemType.toLowerCase() === 'nft') {
      if (contractAddress) {
        // Ethereum minting
        result = await createEthereumMint(
          privateKey,
          mintName,
          symbol,
          description,
          imageUrl,
          contractAddress
        );
      } else if (useTipLink) {
        // Solana with TipLink
        result = await createMintWithTipLink(
          privateKey,
          mintName,
          symbol,
          description,
          mintLimit,
          imageUrl,
          clientName
        );
      } else {
        // Solana without TipLink
        result = await mintNFTOnSolana(
          privateKey,
          mintName,
          symbol,
          description,
          imageUrl
        );
      }
    } else {
      result = await createCampaignAndDispenser(
        privateKey,
        symbol,
        mintAddress,
        amount,
        mintLimit,
        mintName,
        description,
        imageUrl,
        decimals
      );
    }

    if (result) {
      return res.status(200).send({
        state: 'success',
        data: result,
      });
    }

    return res.status(400).send({
      state: 'failed',
      message: 'Minting failed',
    });
  } catch (error) {
    console.log('🚀 ~ redeemToken ~ error:', error);
    return res.status(400).send({
      state: 'failed',
      message: error.message,
    });
  }
});

const getNFTsByAddress = catchAsync(async (req, res) => {
  const { walletAddress, blockchain } = req.params;

  try {
    let nfts = [];

    if (blockchain.toLowerCase() === 'solana') {
      // Setup connection and Metaplex
      const connection = new Connection(clusterApiUrl(SOLANA_NETWORK));
      const metaplex = Metaplex.make(connection).use(bundlrStorage());

      // Fetch NFTs owned by the wallet address
      nfts = await metaplex.nfts().findAllByOwner(walletAddress);
    } else if (blockchain.toLowerCase() === 'ethereum') {
      // Replace with appropriate API endpoint to fetch NFTs
      const response = await axios.get(`https://api.opensea.io/api/v1/assets`, {
        params: {
          owner: walletAddress,
          order_direction: 'desc',
          offset: 0,
          limit: 50,
        },
      });

      nfts = response.data.assets;
    } else {
      return res.status(400).send({
        state: 'failed',
        message: 'Unsupported blockchain',
      });
    }

    // Format and return the NFT data
    const formattedNFTs = nfts.map((nft) => ({
      name: nft.name,
      symbol: nft.symbol,
      uri: nft.uri || nft.image_url,
      metadata: nft.metadata || {
        description: nft.description,
        image: nft.image_url,
      },
    }));

    return res.status(200).json({
      state: 'success',
      data: formattedNFTs,
    });
  } catch (error) {
    console.log('🚀 ~ getNFTsByAddress ~ error:', error);
    return res.status(400).send({
      state: 'failed',
      message: error.message,
    });
  }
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

    const wallet = ethers.Wallet.fromMnemonic(phrase);
    const walletAddress = wallet.address;
    const solAddress = await getSolanaAddress(phrase, 0);
    const btc = await bitcoinAddress(phrase, 0);

    const [
      { balanceInEth, balanceInPolygon, balanceInSolana },
      { ethERC20Balances, polygonERC20Balances },
      tokenAccounts,
    ] = await Promise.all([
      getBalance({
        ethAddress: walletAddress,
        solanaAddress: solAddress.address,
        btcAddress: btc ?? '',
      }),
      fetchERC20TokenBalance({
        address: walletAddress,
      }),
      solanaProvider.getParsedTokenAccountsByOwner(
        new PublicKey(solAddress.address),
        {
          programId: TOKEN_PROGRAM_ID,
        }
      ),
    ]);

    const haveBalance =
      balanceInEth > 0 ||
      balanceInPolygon > 0 ||
      balanceInSolana > 0 ||
      ethERC20Balances.length > 0 ||
      polygonERC20Balances.length > 0 ||
      tokenAccounts.value.length > 0;

    const walletAccounts = [
      {
        address: walletAddress,
        name: '',
        nodeNumber: 0,
        avatarNum: 1,
      },
    ];

    const apiUrl = `${ENS_GATEWAY_URL}/names/${walletAddress}`;
    const response = await axios.get(apiUrl);
    if (response.data.length > 0 && response.data[0].owner === walletAddress) {
      const ensData = response.data[0];
      return res.status(200).send({
        state: 'success',
        mnemonic: phrase,
        activeWalletObject: wallet,
        privateKey: await encryptMessage(wallet.privateKey),
        solanaPrivateKey: await encryptMessage(solAddress.privateKey),
        walletAddress,
        balanceInEth,
        balanceInPolygon,
        balanceInSolana,
        haveBalance,
        btcAddress: btc,
        solanaAddress: solAddress.address,
        ensData,
        walletAccounts,
        activeNetwork: 'ethereum',
      });
    }

    return res.status(200).send({
      state: 'success',
      mnemonic: phrase,
      activeWalletObject: wallet,
      privateKey: await encryptMessage(wallet.privateKey),
      solanaPrivateKey: await encryptMessage(solAddress.privateKey),
      walletAddress,
      balanceInEth,
      balanceInPolygon,
      balanceInSolana,
      haveBalance,
      btcAddress: btc,
      solanaAddress: solAddress.address,
      walletAccounts,
      activeNetwork: 'ethereum',
    });
  } catch (error) {
    return res.status(400).send({
      state: false,
      mnemonic: null,
    });
  }
});

module.exports = {
  sendToken,
  sendNFT,
  setEns,
  checkEnsName,
  getEnsName,
  getEnsAddress,
  createWallet,
  getWalletFromMnemonic,
  fetchWalletData,
  decryptKey,
  nftList,
  redeemToken,
  getNFTsByAddress,
  decrypt,
};
