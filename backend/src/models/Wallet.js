const { Schema, model } = require('mongoose');

const walletSchema = new Schema(
  {
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    username: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const Wallet = model('Wallet', walletSchema);
module.exports = Wallet;
