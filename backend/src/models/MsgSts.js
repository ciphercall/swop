const mongoose = require('mongoose');

const messageStatusSchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      required: true,
      unique: true, // Add unique index
    },
    senderWalletAddress: {
      // Re-introduce the field
      type: String,
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read', 'pending', 'failed'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MessageStatus', messageStatusSchema);
