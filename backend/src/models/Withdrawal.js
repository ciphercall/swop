const { Schema, model } = require('mongoose');

const withdrawalSchema = new Schema(
  {
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    amount: {
      type: Number,
    },
    payment_address: {
      type: String,
    },
    payment_method: {
      type: String,
    },
    payment_status: {
      type: String,
      default: 'pending',
    },
  },
  { timestamps: true }
);

const Withdrawal = model('Withdrawal', withdrawalSchema);
module.exports = Withdrawal;
