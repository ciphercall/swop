const { Schema, model } = require('mongoose');

const usereSchema = new Schema(
  {
    name: {
      type: String,
      minlength: 3,
      maxlength: 500,
      required: true,
    },
    email: {
      type: String,
      required: true,
      minlength: 3,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
    },
    countryCode: {
      type: String,
      default: '+1',
    },
    countryFlag: {
      type: String,
      default: 'US',
    },
    mobileNo: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    apt: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    dob: {
      type: Number,
      default: null,
    },
    profilePic: {
      type: String,
      default:
        'https://res.cloudinary.com/bayshore/image/upload/v1681031967/default_avatar_pxnxzs.png',
    },
    referralCode: {
      type: String,
      required: true,
    },
    referralLink: {
      type: String,
      required: true,
    },
    socialSignup: {
      type: Boolean,
      required: true,
      default: false,
    },
    isPremiumUser: {
      type: Boolean,
      required: true,
      default: false,
    },
    rewardAmount: {
      type: Number,
      default: 0,
    },
    primaryMicrosite: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
      default: null,
    },
    microsites: {
      type: [Schema.Types.ObjectId],
      ref: 'Microsite',
      default: [],
    },
    subscriber: {
      type: [Schema.Types.ObjectId],
      ref: 'Subscriber',
      default: [],
    },
    tap: {
      type: [Object],
      default: [],
    },
    notificationToken: {
      type: String,
      default: '',
    },
    correlationId: {
      type: String,
      default: '',
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    paymentInfo: {
      referral: [Object],
      subscribe: {
        subscriptionStartDate: {
          type: Number,
          required: false,
          default: null,
        },
        subscriptionEndDate: {
          type: Number,
          required: false,
          default: null,
        },
        transactionData: {
          type: [Schema.Types.ObjectId],
          ref: 'Transaction',
          default: [],
        },
      },
    },
    privyId: { type: String },
    ethereumWallet: { type: String }, // Ethereum Wallet Address
    solanaWallet: { type: String }, // Solana Wallet Address
  },
  { timestamps: true }
);

const User = model('User', usereSchema);
module.exports = User;
