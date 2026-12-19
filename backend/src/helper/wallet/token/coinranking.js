const axios = require('axios');
const { COIN_RANKING_API_KEY } = require('../../../config');

const getTokenData = async (tokenSymbols) => {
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

const getAllTokenDataFromCoinRanking = async (tokens) => {
  const tokenSymbols = tokens.map((token) => token.metadata.symbol);

  const tokenInfos = await getTokenData(tokenSymbols);

  const tokenDataWithSparkline = tokens
    .map((token) => {
      const { symbol } = token.metadata;
      const info = tokenInfos.get(symbol.toLowerCase());

      if (info) {
        return {
          ...token,
          data: {
            ...info,
            sparkline: info.sparkline.filter(Boolean),
            color: token?.data?.color || info.color,
          },
        };
      }

      return null;
    })
    .filter(Boolean);

  return tokenDataWithSparkline;
};

module.exports = {
  getAllTokenDataFromCoinRanking,
};
