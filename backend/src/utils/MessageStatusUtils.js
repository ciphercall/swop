const { v4: uuidv4 } = require('uuid');
const MessageStatus = require('../models/MsgSts');

class MessageStatusUtils {
  // eslint-disable-next-line no-useless-constructor, no-restricted-syntax
  constructor() {
    // I can optionally connect to the database here if needed
  }

  // eslint-disable-next-line class-methods-use-this, no-restricted-syntax
  async getMessageStatus(messageId, maxRetries = 3, defaultValue = 'read') {
    let retries = 0;

    while (retries < maxRetries) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const messageStatus = await MessageStatus.findOne({ messageId });

        if (messageStatus) {
          return {
            status: messageStatus.status,
            senderWalletAddress: messageStatus.senderWalletAddress,
          };
        }
        // No entry found, return default status
        return defaultValue;
      } catch (error) {
        console.error('Error fetching message status:', error);

        // Consider more specific error handling or custom error types
        if (retries === maxRetries - 1) {
          // Check if this is the last retry
          throw error; // Re-throw to propagate the error upwards
        }

        // eslint-disable-next-line no-plusplus
        retries++;
      }
    }

    // Handle scenarios if the loop ends without a successful fetch
    console.error(
      `Failed to get message status for ${messageId} after ${maxRetries} attempts.`
    );
    // ... Add error handling (returning a default response or throwing an error)
  }

  // eslint-disable-next-line class-methods-use-this, no-restricted-syntax
  async createMessageStatus(messageId, senderWalletAddress, initialStatus) {
    try {
      const messageStatus = new MessageStatus({
        messageId,
        senderWalletAddress,
        status: initialStatus || 'sent',
      });

      const savedMessageStatus = await messageStatus.save(); // Save and store the result
      console.log(`Message status created with ID: ${messageId}`);

      return savedMessageStatus; // Return the newly created document
    } catch (error) {
      if (error.code === 11000) {
        // Duplicate key error
        throw new Error(`Duplicate messageId: ${messageId}`);
      } else {
        console.error(`Error creating message status: ${error.message}`);
        throw error;
      }
    }
  }

  // eslint-disable-next-line class-methods-use-this, no-restricted-syntax
  async updateMessageStatusByMessageId(
    messageId,
    newStatus,
    walletAddress = null
  ) {
    const query = { messageId };
    if (walletAddress) {
      query.senderWalletAddress = walletAddress;
    }
  
    try {
      const updatedStatus = await MessageStatus.findOneAndUpdate(
        query,
        { status: newStatus },
        { new: true }
      );
  
      if (!updatedStatus) {
        throw new Error(
          `Message status with ID ${messageId} ${
            walletAddress ? `and walletAddress ${walletAddress}` : ''
          } not found`
        );
      } else {
        console.log(`Message status updated to ${newStatus}`);
        return updatedStatus;
      }
    } catch (error) {
      console.error(`Error updating message status: ${error.message}`);
      throw error;
    }
  }  

  // eslint-disable-next-line class-methods-use-this, no-restricted-syntax
  async getUnreadMessageIds(walletAddress) {
    try {
      const unreadMessageDocs = await MessageStatus.find({
        status: { $ne: 'read' },
        senderWalletAddress: walletAddress, // Match the sender's wallet address
      }).select('messageId');

      return unreadMessageDocs.map((doc) => doc.messageId);
    } catch (error) {
      console.error('Error fetching unread message IDs:', error);
      throw error;
    }
  }

  // eslint-disable-next-line class-methods-use-this, no-restricted-syntax
  async deleteMsgSts() {
    try {
      const deleteResult = await MessageStatus.deleteMany({ status: 'read' });
      console.log(
        `Deleted ${deleteResult.deletedCount} messages with status 'read'`
      );
      return 'Messages Deleted';
    } catch (error) {
      console.error(`Error deleting read messages: ${error.message}`);
      return 'Error Deleting Messages';
    }
  }
}

module.exports = new MessageStatusUtils(); // Export an instance of the class
