const { desktopConnect } = require('../../../helper/connection/desktopConnect');
const {
  getTransactions,
} = require('../../../helper/transaction/getTransactionLists');
const Connection = require('../../../models/Connection');
const Microsite = require('../../../models/Microsite');
const catchAsync = require('../../../utils/catchAsync'); // Adjust the path to your utility

const getFeedDesktop = catchAsync(async (req, res) => {
  const { id, ethAddress, solAddress } = req.body;

  // Fetch connection data and sort by 'date'
  const { cId } = await Connection.findOne({
    userId: id,
  });

  const connections = await desktopConnect({ following: cId });

  // Fetch microsites with 'createdAt'
  const microsites = await Microsite.find({ parentId: id })
    .select('_id createdAt')
    .lean(); // Use lean() for plain JavaScript objects

  // Map microsites array to match the structure of data array
  const micrositesMapped = microsites.map((microsite) => ({
    _id: microsite._id,
    timestamp: new Date(microsite.createdAt).getTime(), // Convert to milliseconds for consistency
  }));

  const transactionData = await getTransactions(solAddress, ethAddress);

  // Merge the two arrays (add 'createdAt' to the connection objects)
  const combinedArray = [
    ...connections.map((item) => ({
      ...item,
      timestamp: item?.date ? new Date(item.date).getTime() : null, // Convert to milliseconds
    })),
    ...micrositesMapped,
    ...transactionData.map((txn) => ({
      ...txn,
      timestamp:
        typeof txn.timestamp === 'string'
          ? parseInt(txn.timestamp, 10) * 1000 // Convert Unix timestamp string to milliseconds
          : txn.timestamp * 1000, // If already a number, just multiply to get milliseconds
    })),
  ].filter((item) => item.timestamp); // Filter out any items without a timestamp

  // Sort the combined array by 'timestamp' in descending order
  const sortedCombinedArray = combinedArray.sort(
    (a, b) => b.timestamp - a.timestamp
  );

  // const first20Items = sortedCombinedArray.slice(0, 20);

  // Send the merged and sorted data in the response
  res.status(200).json({
    state: 'success',
    message: 'Feed data retrieved and sorted successfully',
    feedData: sortedCombinedArray,
    // feedData: transactionData,
    // transactionData: transactionData.length,
  });
});

module.exports = {
  getFeedDesktop,
};
