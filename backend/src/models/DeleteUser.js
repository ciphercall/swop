const mongoose = require('mongoose');

const usereSchema = new mongoose.Schema(
  {
    _id: {
      type: mongoose.Schema.Types.ObjectId,
    },
    name: {
      type: String,
      minlength: 3,
      maxlength: 500,
    },
    email: {
      type: String,
      required: true,
      minlength: 3,
      lowercase: true,
    },
    mobileNo: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    dob: {
      type: Number,
      required: true,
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
    microsites: {
      type: Array,
      default: [],
    },
    subscriber: {
      type: Array,
      default: [],
    },
    tap: {
      type: Array,
      default: [],
    },
    notificationToken: {
      type: String,
      required: true,
      default: '',
    },
    correlationId: {
      type: String,
      required: true,
      default: '',
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    paymentInfo: {
      referral: [],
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
        transactionData: [],
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DeleteUser', usereSchema);
