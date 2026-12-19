const { Schema, model } = require('mongoose');

const transactionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    receipt: {
      price: {
        type: String,
      },
      orderId: {
        type: String,
      },
      packageName: {
        type: String,
      },
      productId: {
        type: String,
      },
      purchaseTime: {
        type: Number,
      },
      purchaseState: {
        type: Number,
      },
      purchaseToken: {
        type: String,
      },
      quantity: {
        type: Number,
      },
      autoRenewing: {
        type: Boolean,
      },
      acknowledged: {
        type: Boolean,
      },
    },
  },
  { timestamps: true }
);

const Transaction = model('Transaction', transactionSchema);
module.exports = Transaction;
