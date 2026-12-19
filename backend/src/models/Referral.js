const { Schema, model } = require('mongoose');

const referralSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    buttonName: {
      type: String,
      required: true,
    },
    referralCode: {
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
  },
  { timestamps: true }
);

const Referral = model('Referral', referralSchema);

module.exports = Referral;
