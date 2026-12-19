const { ethers } = require('ethers');
const axios = require('axios');
const fs = require('fs');
const { PublicKey } = require('@solana/web3.js');

const { TOKEN_PROGRAM_ID } = require('@solana/spl-token');
const catchAsync = require('../../utils/catchAsync');
const { AppError } = require('../../utils/appError');

const {
  fetchCoinDataAndCache,
} = require('../../helper/wallet/apis');

const {
  getSolanaAddress,
  bitcoinAddress,
  bitcoinCashAddress,
  liteCoinAddress,
} = require('../../helper/wallet/address');

const {
  etherGasFee,
  polygonGasFee,
  solanaGasFee,
} = require('../../helper/wallet/gasFees');

const {
  getEthereumTransactions,
  getPolygonTransactions,
  getSolTransactions,
  getBaseTransactions,
} = require('../../helper/wallet/transactions');

const {
  sendETH,
  sendMatic,
  sendSolana,
  sendSplTokens,
  sendEthTokens,
  sendMaticTokens,
} = require('../../helper/wallet/tokenTransfer');

const {
  getEthereumNFTs,
  getPolygonNFTs,
  getSolanaMetaplexNfts,
} = require('../../helper/wallet/nft');

const {
  getDataFromRedis,
  setDataInRedis,
  setDataInRedisWithDuration,
} = require('../../utils/redis');

const { ethereum, polygon, solana, base } = require('../../utils/provider');

const { splTokenFromHelius } = require('../../helper/wallet/splToken');

const ethProvider = ethereum;
const polygonProvider = polygon;
const solanaProvider = solana;
const baseProvider = base;

const {
  ETHEREUM_MAINNET_URL,
  POLYGON_MAINNET_URL,
  COIN_RANKING_API_KEY,
  SOLSCAN_API_KEY,
  BASE_MAINNET_URL,
} = require('../../config');

const getBalance = async (address) => {
  const { ethAddress, solanaAddress } = address;
  try {
    const [etherBalance, polygonBalance, solanaBalance, baseBalance] =
      await Promise.all([
        ethProvider.getBalance(ethAddress),
        polygonProvider.getBalance(ethAddress),
        solanaProvider.getBalance(new PublicKey(solanaAddress)),
        baseProvider.getBalance(ethAddress),
      ]);

    const balanceInEth = ethers.utils.formatEther(etherBalance);
    const balanceInPolygon = ethers.utils.formatEther(polygonBalance);
    const balanceInSolana = solanaBalance / 1000000000;
    const balanceInBase = ethers.utils.formatEther(baseBalance);

    return {
      balanceInEth: Number(balanceInEth),
      balanceInPolygon: Number(balanceInPolygon),
      balanceInSolana: Number(balanceInSolana),
      balanceInBase: Number(balanceInBase),
    };
  } catch (error) {
    return {
      balanceInEth: 0,
      balanceInPolygon: 0,
      balanceInSolana: 0,
      balanceInBase: 0,
    };
  }
};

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

  //Different blockchain address
  const btcCash = await bitcoinCashAddress(mnemonic, walletIndex);
  const ltc = await liteCoinAddress(mnemonic, walletIndex);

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

  return res.status(200).send({
    mnemonic,
    activeWalletObject: wallet,
    privateKey: wallet.privateKey,
    solanaPrivateKey: solAddress.privateKey,
    walletAddress,
    balanceInEth,
    balanceInPolygon,
    balanceInSolana,
    haveBalance,
    btcAddress: btc,
    btcCashAddress: btcCash,
    solanaAddress: solAddress.address,
    liteCoinAddress: ltc,
  });
});

const calculateGasFee = catchAsync(async (req, res) => {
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
  if (req.body.network === 'solana') {
    if (balanceInSolana > 0) {
      const gasFeeInSol = await solanaGasFee();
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
}) => {
  const gasFeeInSol = await solanaGasFee();
  if (balanceInSolana < Number(gasFeeInSol)) {
    return false;
  }

  if (tokenType === 'native') {
    if (balanceInSolana < Number(gasFeeInSol) + Number(tokenAmount)) {
      return false;
    }
    const hash = await sendSolana({
      solanaPrivateKey,
      receiverAddress,
      tokenAmount,
      message: '',
      isRedeem: false,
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
    message: '',
    isRedeem: false,
  });
  return {
    transaction_hash: txObj,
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

    console.log(txResult);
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
  console.log('🚀 ~ fetchERC20TokenDataAndCache ~ address:', address);
  if (!address) return [];
  try {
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
  } catch (error) {
    console.log('fetchERC20TokenDataAndCache error:', error);
    return [];
  }
};

const ethToken = async (address) => {
  if (!address) return [];
  const cacheData = await getDataFromRedis(`ethTokenDataOf${address}`);
  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    return parsedData;
  }

  const fetchdata = await fetchERC20TokenDataAndCache(
    address,
    ETHEREUM_MAINNET_URL || ''
  );
  await setDataInRedisWithDuration(
    `ethTokenDataOf${address}`,
    120,
    JSON.stringify(fetchdata)
  );
  return fetchdata;
};

const polygonToken = async (address) => {
  if (!address) return [];
  const cacheData = await getDataFromRedis(`polygonTokenDataOf${address}`);
  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    return parsedData;
  }

  const fetchdata = await fetchERC20TokenDataAndCache(
    address,
    POLYGON_MAINNET_URL || ''
  );
  await setDataInRedisWithDuration(
    `polygonTokenDataOf${address}`,
    120,
    JSON.stringify(fetchdata)
  );
  return fetchdata;
};

const baseToken = async (address) => {
  if (!address) return [];
  const cacheData = await getDataFromRedis(`baseTokenDataOf${address}`);

  if (cacheData) {
    const parsedData = JSON.parse(cacheData);
    return parsedData;
  }

  const fetchdata = await fetchERC20TokenDataAndCache(
    address,
    BASE_MAINNET_URL
  );

  await setDataInRedisWithDuration(
    `baseTokenDataOf${address}`,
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
  try {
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
        token?.contractAddress !==
        'GAZdd2hYbh3cpSp8kKJvgpXQ5Bqf6WFybef7nXwKrXG2'
    );

    await setDataInRedisWithDuration(
      `splTokenDataOf${address}`,
      600, // 10 minutes
      JSON.stringify(filteredTokens)
    );

    return filteredTokens;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      // Handle Axios-specific errors
      console.error('Axios error:', error.message);
    } else {
      // Handle general errors
      console.error('Error:', error);
    }
    return [];
  }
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

const getAllTokenDataFromCoinRanking = async (tokenSymbols) => {
  const options = {
    method: 'GET',
    headers: {
      'x-access-token': COIN_RANKING_API_KEY,
    },
    url: `https://api.coinranking.com/v2/coins?symbols=${tokenSymbols.join(
      ','
    )}`,
  };

  const { data } = await axios.request(options);
  const { coins } = data.data;

  const validCoins = coins.filter(
    (item) =>
      item.sparkline.length > 0 &&
      item.symbol !== 'SWOP' &&
      item.uuid !== 'oofXBUEYO' &&
      item.uuid !== 'hxpWQ1Cjn' &&
      item.rank < 1000
  );
  const reducecoins = validCoins.reduce((map, item) => {
    const { symbol } = item;
    map.set(symbol.toLowerCase(), item);
    return map;
  }, new Map());

  return reducecoins;
};

const tokenList = catchAsync(async (req, res) => {
  const { ethAddress, solanaAddress, btcAddress } = req.body;
  if (!ethAddress && !solanaAddress && !btcAddress) {
    return res.status(400).send({
      message: 'Invalid request',
      result: [],
      tokenPrices: [],
    });
  }

  const [
    tokenBalance,
    ethTokenList,
    polygonTokenList,
    baseTokenList,
    solanaTokenList,
  ] = await Promise.all([
    getBalance({ ethAddress, solanaAddress, btcAddress }),
    ethToken(ethAddress),
    polygonToken(ethAddress),
    baseToken(ethAddress),
    splTokenFromHelius(solanaAddress),
  ]);

  const BASE_URL = `${req.protocol}://${req.get('host')}/public/crypto-icons/`;
  const createToken = (item, network, tokenType) => {
    if (item.metadata && item.metadata.symbol) {
      let { logo } = item.metadata;
      if (
        fs.existsSync(
          `./public/crypto-icons/${item.metadata.symbol.toUpperCase()}.png`
        )
      ) {
        logo = `${BASE_URL}${item.metadata.symbol.toUpperCase()}.png`;
      }
      return {
        ...item,
        metadata: {
          ...item.metadata,
          logo,
        },
        network,
        tokenType,
      };
    }
  };

  const ethERC20Token = ethTokenList.map((item) =>
    createToken(item, 'ethereum', 'erc20')
  );
  const polygonERC20Token = polygonTokenList.map((item) =>
    createToken(item, 'polygon', 'erc20')
  );

  const baseERC20Token = baseTokenList.map((item) =>
    createToken(item, 'base', 'erc20')
  );

  const splTokenData = solanaTokenList.map((item) =>
    createToken(item, 'solana', 'spl')
  );
  const nativeToken = [
    createToken(
      {
        data: { color: '#000000' },
        contractAddress: null,
        balance: tokenBalance.balanceInEth,
        metadata: {
          name: 'Ethereum',
          symbol: 'ETH',
          logo: `${BASE_URL}ETH.png`,
          decimals: 18,
        },
      },
      'ethereum',
      'native'
    ),
    createToken(
      {
        data: { color: '#8247e5' },
        contractAddress: null,
        balance: tokenBalance.balanceInPolygon,
        metadata: {
          name: 'Polygon',
          symbol: 'MATIC',
          logo: `${BASE_URL}MATIC.png`,
          decimals: 18,
        },
      },
      'polygon',
      'native'
    ),
    createToken(
      {
        data: { color: '#FFD700' },
        contractAddress: null,
        balance: tokenBalance.balanceInBase,
        metadata: {
          name: 'Base',
          symbol: 'BASE',
          logo: `${BASE_URL}BASE.png`,
          decimals: 18,
        },
      },
      'base',
      'native'
    ),
    createToken(
      {
        data: { color: '#66F9A1' },
        contractAddress: null,
        balance: tokenBalance.balanceInSolana,
        metadata: {
          name: 'Solana',
          symbol: 'SOL',
          logo: `${BASE_URL}SOL.png`,
          decimals: 9,
        },
      },
      'solana',
      'native'
    ),
  ];

  const tokenData = [
    ...nativeToken,
    ...ethERC20Token.filter(Boolean),
    ...polygonERC20Token.filter(Boolean),
    ...baseERC20Token.filter(Boolean),
    ...splTokenData.filter(Boolean),
  ];

  const tokenSymbols = tokenData.map((item) => item.metadata.symbol);

  const tokensInfo = await getAllTokenDataFromCoinRanking(tokenSymbols);

  const result = tokenData
    .map((token) => {
      const { symbol } = token.metadata;
      const filterCoin = tokensInfo.get(symbol.toLowerCase());
      return filterCoin
        ? {
            ...token,
            data: {
              ...filterCoin,
              sparkline: filterCoin.sparkline.filter(Boolean),
              color: token?.data?.color || filterCoin.color,
            },
          }
        : null;
    })
    .filter(Boolean);

  const tokenPrices = result.map((item) => {
    const key = item.data.symbol;
    const value = item.data.price;
    return {
      [key]: value,
    };
  });

  await setDataInRedis('tokenPrices', tokenPrices);

  return res.status(200).send({
    message: 'success',
    result,
    tokenPrices,
  });
});

const transactionsList = catchAsync(async (req, res) => {
  // const tx = await getSolTransactions(req.body.solanaAddress);
  // return res.status(200).send({
  //   message: 'success',
  //   result: tx,
  // });

  // const baseProvider = await base._networkPromise;
  // const baseTxList = await getBaseTransactions(
  //   baseProvider,
  //   req.body.ethAddress
  // );
  // return res.status(200).send({
  //   message: 'success',
  //   result: baseTxList,
  // });

  const [providerObj, polygonProviderObj, solTransaction, tokenPriceCache] =
    await Promise.all([
      ethProvider._networkPromise,
      polygonProvider._networkPromise,
      getSolTransactions(req.body.solanaAddress),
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

  const { baseTxnList, erc20BaseTxlist } = await getBaseTransactions(
    8453,
    req.body.ethAddress
  );

  const ethereumTxList = [...erc20txlist, ...ethTxnList];
  const polygonTxList = [...erc20PolygonTxlist, ...polygonTxnList];
  const baseTxList = [...erc20BaseTxlist, ...baseTxnList];

  const ethereumTxListWithNetwork = ethereumTxList.map((item) => ({
    ...item,
    tokenName: item.tokenName || 'Ethereum',
    tokenDecimal: item.tokenDecimal || 18,
    tokenSymbol: item.tokenSymbol || 'ETH',
    isRedeemable: false,
    redeemLink: '',
    isClaimed: false,
    network: 'ethereum',
  }));
  const polygonTxListWithNetwork = polygonTxList.map((item) => ({
    ...item,
    tokenName: item.tokenName || 'Matic',
    tokenDecimal: item.tokenDecimal || 18,
    tokenSymbol: item.tokenSymbol || 'MATIC',
    isRedeemable: false,
    redeemLink: '',
    isClaimed: false,
    network: 'polygon',
  }));
  const baseTxListWithNetwork = baseTxList.map((item) => ({
    ...item,
    tokenName: item.tokenName || 'Base',
    tokenDecimal: item.tokenDecimal || 18,
    tokenSymbol: item.tokenSymbol || 'ETH',
    isRedeemable: false,
    redeemLink: '',
    isClaimed: false,
    network: 'base',
  }));

  const txnList = [
    ...ethereumTxListWithNetwork,
    ...polygonTxListWithNetwork,
    ...baseTxListWithNetwork,
  ];

  const uniqueArr = txnList.filter(
    (item, index, self) => index === self.findIndex((t) => t.hash === item.hash)
  );

  const itemWithPrices = await Promise.all(
    uniqueArr.map(async (item) => {
      const networkSymbols = {
        ethereum: 'ETH',
        polygon: 'MATIC',
        solana: 'SOL',
        base: 'BASE',
      };
      const tokenSymbol =
        item.tokenSymbol || networkSymbols[item.network] || null;

      if (priceData && tokenSymbol) {
        const tokenObj = priceData.find((obj) =>
          Object.prototype.hasOwnProperty.call(obj, tokenSymbol.toUpperCase())
        );

        if (tokenObj) {
          const tokenAmount = Number(item.value) / 10 ** item.tokenDecimal;
          const tokenPrice = Number(tokenObj[tokenSymbol.toUpperCase()]);
          const txValue = tokenAmount * tokenPrice;
          return {
            ...item,
            tokenPrice: txValue,
            value: tokenAmount,
          };
        }
      }

      return {
        ...item,
        tokenPrice: null,
        value: Number(item.value) / 10 ** item.tokenDecimal,
      };
    })
  );

  const allTxList = [...itemWithPrices, ...solTransaction];

  const sortedItemList = allTxList.sort(
    (txn1, txn2) => parseInt(txn2.timeStamp, 10) - parseInt(txn1.timeStamp, 10)
  );

  const filteredList = sortedItemList.filter((item) => item.value > 0);

  return res.status(200).send({
    message: 'success',
    result: filteredList,
  });
});

const nftList = catchAsync(async (req, res) => {
  const { address, solanaAddress } = req.params;
  const ethNFT = await getEthereumNFTs(address);
  const polygonNFT = await getPolygonNFTs(address);
  // const solanaNFT = await getSolanaNFTs(solanaAddress);
  const solanaNFT = await getSolanaMetaplexNfts(solanaAddress);

  return res.status(200).send({
    message: 'success',
    result: [...ethNFT, ...polygonNFT, ...solanaNFT],
  });
});

module.exports = {
  sendToken,
  calculateGasFee,
  fetchWalletData,
  tokenList,
  transactionsList,
  nftList,
};
