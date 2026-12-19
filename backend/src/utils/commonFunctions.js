const getRandomInt = (min, max) => {
  //returned value range is: min >= randomInt < max
  const randomInt = Math.floor(Math.random() * (max - min) + min);
  return randomInt;
};

module.exports = {
  getRandomInt,
};
