const { Schema, model } = require('mongoose');

const redeemLinkSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    tokenType: {
      type: String,
      required: true,
    },
    network: {
      type: String,
      default: 'solana',
    },
    imageUrl: {
      type: String,
      required: true,
    },
    tokenUrl: {
      type: String,
      required: true,
    },
    link: {
      type: String,
      required: false,
    },
    evmLink: [
      {
        link: {
          type: String,
          required: true,
        },
        txHash: {
          type: String,
          required: true,
        },
        isClaimed: {
          type: Boolean,
          default: false,
        },
      },
    ],
    mintName: {
      type: String,
      required: true,
    },
    mintLimit: {
      type: Number,
      default: 0,
    },
    amount: {
      type: Number,
      default: 0,
    },
    symbol: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
    totalTap: {
      type: Number,
      default: 0,
    },
    poolId: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const RedeemLink = model('RedeemLink', redeemLinkSchema);

module.exports = RedeemLink;
