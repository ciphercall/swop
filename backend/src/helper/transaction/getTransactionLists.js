const { ethereum, polygon } = require('../../utils/provider');
const { getDataFromRedis } = require('../../utils/redis');
const {
  getEthereumTransactions,
  getPolygonTransactions,
  getBaseTransactions,
  getSolTransactions,
} = require('../wallet/transactions');

const getTransactions = async (solanaAddress, ethAddress) => {
  const ethProvider = ethereum;
  const polygonProvider = polygon;

  const [providerObj, polygonProviderObj, solTransaction, tokenPriceCache] =
    await Promise.all([
      ethProvider._networkPromise,
      polygonProvider._networkPromise,
      getSolTransactions(solanaAddress),
      getDataFromRedis('tokenPrices'),
    ]);

  const networkType = providerObj.name;
  const polygonNetworkType = polygonProviderObj.name;
  const priceData = JSON.parse(tokenPriceCache);

  const { erc20txlist, ethTxnList } = await getEthereumTransactions(
    networkType,
    ethAddress
  );

  const { polygonTxnList, erc20PolygonTxlist } = await getPolygonTransactions(
    polygonNetworkType,
    ethAddress
  );

  const { baseTxnList, erc20BaseTxlist } = await getBaseTransactions(
    8453,
    ethAddress
  );

  const ethereumTxList = [...erc20txlist, ...ethTxnList];
  const polygonTxList = [...erc20PolygonTxlist, ...polygonTxnList];
  const baseTxList = [...erc20BaseTxlist, ...baseTxnList];

  const txnList = [
    ...ethereumTxList.map((item) => ({
      ...item,
      network: 'ethereum',
      tokenName: item.tokenName || 'Ethereum',
      tokenDecimal: item.tokenDecimal || 18,
      tokenSymbol: item.tokenSymbol || 'ETH',
      isRedeemable: false,
      redeemLink: '',
      isClaimed: false,
    })),
    ...polygonTxList.map((item) => ({
      ...item,
      network: 'polygon',
      tokenName: item.tokenName || 'Matic',
      tokenDecimal: item.tokenDecimal || 18,
      tokenSymbol: item.tokenSymbol || 'MATIC',
      isRedeemable: false,
      redeemLink: '',
      isClaimed: false,
    })),
    ...baseTxList.map((item) => ({
      ...item,
      network: 'base',
      tokenName: item.tokenName || 'Base',
      tokenDecimal: item.tokenDecimal || 18,
      tokenSymbol: item.tokenSymbol || 'ETH',
      isRedeemable: false,
      redeemLink: '',
      isClaimed: false,
    })),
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

  // const sortedItemList = allTxList.sort(
  //   (txn1, txn2) => parseInt(txn2.timeStamp, 10) - parseInt(txn1.timeStamp, 10)
  // );

  // Filter out unnecessary data before returning
  return allTxList
    .filter((item) => item.value > 0)
    .map(({ from, to, timeStamp, value, tokenSymbol }) => ({
      from,
      to,
      timestamp: timeStamp,
      value,
      tokenSymbol,
    }));
};

module.exports = { getTransactions };
