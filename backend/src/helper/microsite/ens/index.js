const axios = require('axios');

const { ENS_GATEWAY_URL } = require('../../../config');
const fetchEnsData = async (ens) => {
  const apiUrl = `${ENS_GATEWAY_URL}/get/${ens}`;
  try {
    const res = await axios.get(apiUrl);
    if (res.data.owner) {
      return {
        ens,
        ethAddress: res.data.owner,
        ensData: res.data,
      };
    }
  } catch (error) {
    console.error('ENS fetch error:', error.message);
  }
  return null;
};

const getEnsDataByAddress = async (address) => {
  const apiUrl = `${ENS_GATEWAY_URL}/names/${address}`;
  try {
    const res = await axios.get(apiUrl);
    if (res.data.length > 0) {
      return {
        ens: res.data[0].name,
        ethAddress: address,
        ensData: res.data[0],
      };
    }
  } catch (error) {
    console.error('ENS fetch error:', error.message);
  }
  return null;
};

module.exports = {
  fetchEnsData,
  getEnsDataByAddress,
};
