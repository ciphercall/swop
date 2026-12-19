const last30days = () => {
  const today = new Date().getDate();
  const priorDate = new Date(new Date().setDate(today - 30));
  const timestamp = Math.floor(priorDate / 1000);
  return timestamp;
};

module.exports = last30days;
