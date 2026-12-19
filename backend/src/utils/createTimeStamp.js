const createTimeStamps = (currentTimeStamp, numberOfMonths) => {
  const date = new Date(currentTimeStamp);
  date.setMonth(date.getMonth() + numberOfMonths);
  const expireTimeStamps = date.getTime();
  return expireTimeStamps;
};

module.exports = createTimeStamps;
