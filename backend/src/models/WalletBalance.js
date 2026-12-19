const { Schema, model } = require('mongoose');

const walletBalanceSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    wallet: {
      ethAddress: { type: String },
      solAddress: { type: String },
    },

    balanceHistory: [
      {
        amount: { type: Number },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

const WalletBalance = model('WalletBalance', walletBalanceSchema);

module.exports = WalletBalance;
