const { Schema, model } = require('mongoose');

const subscriberSchema = new Schema(
  {
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    name: {
      type: String,
      max: 500,
      min: 3,
      required: true,
    },
    jobTitle: {
      type: String,
      max: 500,
      min: 3,
    },
    mobileNo: {
      type: String,
    },
    email: {
      type: String,
      default: '',
    },
    walletAddress: {
      type: String,
      default: '',
    },
    website: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const Subsciber = model('Subsciber', subscriberSchema);
module.exports = Subsciber;
