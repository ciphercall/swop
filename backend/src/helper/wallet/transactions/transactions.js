const axios = require('axios');

const { getDataFromRedis } = require('../../../utils/redis');

const {
  ETHERSCAN_API_KEY_TOKEN,
  POLYGONSCAN_API_KEY_TOKEN,
  BASESCAN_API_KEY_TOKEN,
} = require('../../../config');

const { solTransactions, solTxDetails } = require('../apis');
const { decryptMessage } = require('../../../utils/string');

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

    // console.log('maticTransactions', maticTransactions.data.result);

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

/**
 *
 * @param {*} networkType
 * @param {*} address
 */

const getBaseTransactions = async (chainId, address) => {
  const baseURL = `https://api${
    chainId === 8453 ? '' : '-sepolia'
  }.basescan.org/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${BASESCAN_API_KEY_TOKEN}`;

  const baseErc20URL = `https://api${
    chainId === 8453 ? '' : '-sepolia'
  }.basescan.org/api?module=account&action=tokentx&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${BASESCAN_API_KEY_TOKEN}`;

  try {
    const [baseTransactions, erc20TokenTransactions] = await Promise.all([
      axios.get(baseURL),
      axios.get(baseErc20URL),
    ]);

    return {
      baseTxnList: baseTransactions.data.result,
      erc20BaseTxlist: erc20TokenTransactions.data.result,
    };
  } catch (error) {
    return {
      baseTxnList: [],
      erc20BaseTxlist: [],
    };
  }
};

const decryptMemo = async (data) => {
  try {
    const decrypt = await decryptMessage(data);
    const result = `https://tiplink.io/i${decrypt}`;
    return result;
  } catch (error) {
    console.log('🚀 ~ decryptMemo ~ error:', error);
    return '';
  }
};

const getSolTransactions = async (address) => {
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

  const [solana, tokenPriceCache] = await Promise.all([
    solTransactions(address),
    getDataFromRedis('tokenPrices'),
  ]);

  const priceData = JSON.parse(tokenPriceCache);

  const transactionData = await Promise.all(
    [...solana].map(async (item) => {
      const { blockTime, slot, txHash, fee, status } = item;

      const txDetails = await solTxDetails(txHash);

      let isRedeemable = false;
      let redeemLink = '';

      if (
        txDetails.parsedInstruction &&
        txDetails.parsedInstruction.length > 0
      ) {
        const memoInstruction = txDetails.parsedInstruction.find(
          (instruc) =>
            instruc.programId === 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
        );

        if (memoInstruction) {
          isRedeemable = true;
          const match = txDetails.logMessage[4].match(/"([^"]+)"/);
          if (match) {
            const extractedValue = match[1];
            redeemLink = await decryptMemo(extractedValue);
          }
        }

        const parsedInstruction = txDetails.parsedInstruction[0];
        let txValue = null;
        if (parsedInstruction.type === 'sol-transfer') {
          const { source, destination, amount } = txDetails.solTransfers[0];

          const sentAmount = Number(amount) / 10 ** 9;
          const tokenSymbol = 'SOL';

          const tokenObj = priceData.find((obj) =>
            Object.prototype.hasOwnProperty.call(obj, tokenSymbol.toUpperCase())
          );

          if (tokenObj) {
            const tokenPrice = Number(tokenObj[tokenSymbol.toUpperCase()]);
            txValue = Number(sentAmount) * Number(tokenPrice);
          }

          const tx = {
            blockNumber: slot,
            timeStamp: blockTime,
            hash: txHash,
            from: source,
            to: destination,
            value: sentAmount,
            gasPrice: fee,
            isError: '0',
            txreceipt_status: status,
            input: '',
            contractAddress: '',
            cumulativeGasUsed: '',
            gasUsed: '1',
            confirmations: '',
            methodId: '0x',
            functionName: '',
            tokenName: 'Solana',
            tokenSymbol,
            tokenDecimal: 9,
            network: 'solana',
            isRedeemable,
            redeemLink,
            isClaimed: false,
            tokenPrice: txValue,
          };
          return tx;
        }
        if (parsedInstruction.extra) {
          if (txDetails.tokenBalanes && txDetails.tokenBalanes.length > 0) {
            const { name, symbol, decimals } = txDetails.tokenBalanes[0].token;

            const { sourceOwner, destinationOwner, amount } =
              parsedInstruction.extra;

            const sentAmount = Number(amount) / 10 ** decimals;
            const tokenSymbol = symbol || 'NFT';

            const tokenObj = priceData.find((obj) =>
              Object.prototype.hasOwnProperty.call(
                obj,
                tokenSymbol.toUpperCase()
              )
            );

            if (tokenObj) {
              const tokenPrice = Number(tokenObj[symbol.toUpperCase()]);
              txValue = sentAmount * Number(tokenPrice);
            }

            const tx = {
              blockNumber: slot,
              timeStamp: blockTime,
              hash: txHash,
              from: sourceOwner,
              to: destinationOwner,
              value: sentAmount,
              gasPrice: fee,
              isError: '0',
              txreceipt_status: status,
              input: '',
              contractAddress: '',
              cumulativeGasUsed: '',
              gasUsed: '1',
              confirmations: '',
              methodId: '0x',
              functionName: '',
              tokenName: name,
              tokenSymbol,
              tokenDecimal: decimals,
              network: 'solana',
              isRedeemable,
              redeemLink,
              isClaimed: false,
              tokenPrice: txValue,
            };
            return tx;
          }
        }
      }
    })
  );
  return transactionData.filter(Boolean);
};

const getEvmTransactions = async (address) => {
  const ethereum = await getEthereumTransactions('mainnet', address);
  const polygon = await getPolygonTransactions('mainnet', address);
  const base = await getBaseTransactions(8453, address);

  const ethereumTxList = ethereum.map((item) => ({
    ...item,
    tokenName: item.tokenName || 'Ethereum',
    tokenDecimal: item.tokenDecimal || 18,
    tokenSymbol: item.tokenSymbol || 'ETH',
    isRedeemable: false,
    redeemLink: '',
    isClaimed: false,
    network: 'ethereum',
  }));
  const polygonTxList = polygon.map((item) => ({
    ...item,
    tokenName: item.tokenName || 'Matic',
    tokenDecimal: item.tokenDecimal || 18,
    tokenSymbol: item.tokenSymbol || 'MATIC',
    isRedeemable: false,
    redeemLink: '',
    isClaimed: false,
    network: 'polygon',
  }));
  const baseTxList = base.map((item) => ({
    ...item,
    tokenName: item.tokenName || 'Base',
    tokenDecimal: item.tokenDecimal || 18,
    tokenSymbol: item.tokenSymbol || 'ETH',
    isRedeemable: false,
    redeemLink: '',
    isClaimed: false,
    network: 'base',
  }));

  return {
    ethereum: ethereumTxList,
    polygon: polygonTxList,
    base: baseTxList,
  };
};

module.exports = {
  getEthereumTransactions,
  getPolygonTransactions,
  getSolTransactions,
  getBaseTransactions,
  getEvmTransactions,
};
