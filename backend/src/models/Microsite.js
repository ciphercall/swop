const { Schema, model } = require('mongoose');

const micrositeSchema = new Schema(
  {
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    name: {
      type: String,
      minlength: 3,
      maxlength: 500,
      required: true,
    },
    bio: {
      type: String,
      minlength: 2,
      maxlength: 500,
      required: true,
    },
    brandImg: {
      type: String,
      default: '',
    },
    username: {
      type: String,
      required: true,
    },
    profilePic: {
      type: String,
      required: true,
    },
    backgroundImg: {
      type: String,
      default: '',
    },
    backgroundColor: {
      type: String,
      default: '',
    },
    fontColor: {
      type: String,
      default: '',
    },
    secondaryFontColor: {
      type: String,
      default: '',
    },
    fontFamily: {
      type: String,
      default: '',
    },
    themeColor: {
      type: String,
      default: '',
    },
    profileUrl: {
      type: String,
      required: true,
    },
    qrcodeUrl: {
      type: String,
      default: null,
    },
    qrCode: {
      type: Schema.Types.ObjectId,
      ref: 'MicrositeQRCode',
      default: null,
    },
    pkPassUrl: {
      type: String,
      default: '',
    },
    direct: {
      type: Object,
      default: null,
    },
    totalTap: {
      type: Number,
      default: 0,
    },
    connection: {
      type: Schema.Types.ObjectId,
      ref: 'Connection',
    },
    gatedAccess: {
      type: Boolean,
      default: false,
    },
    gatedInfo: {
      contractAddress: {
        type: String,
        default: '',
      },
      eventLink: {
        type: String,
        default: '',
      },
      network: {
        type: String,
        default: 'ethereum',
      },
      tokenId: {
        type: String,
        default: '',
      },
    },
    nfcSerialNo: {
      type: String,
      default: '',
    },
    info: {
      socialTop: [
        {
          type: Schema.Types.ObjectId,
          ref: 'SocialSmall',
        },
      ],
      videoUrl: [
        {
          type: Schema.Types.ObjectId,
          ref: 'EmbedVideo',
        },
      ],
      socialLarge: [
        {
          type: Schema.Types.ObjectId,
          ref: 'SocialLarge',
        },
      ],
      product: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Product',
        },
      ],
      infoBar: [
        {
          type: Schema.Types.ObjectId,
          ref: 'InfoBar',
        },
      ],
      contact: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Contact',
        },
      ],
      ensDomain: [
        {
          type: Schema.Types.ObjectId,
          ref: 'EnsDomain',
        },
      ],
      blog: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Blog',
        },
      ],
      audio: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Audio',
        },
      ],
      video: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Video',
        },
      ],
      redeemLink: [
        {
          type: Schema.Types.ObjectId,
          ref: 'RedeemLink',
        },
      ],
      referral: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Referral',
        },
      ],
      marketPlace: [
        {
          type: Schema.Types.ObjectId,
          ref: 'MarketPlaceLocal',
        },
      ],
    },
    theme: {
      type: Boolean,
      default: false,
    },

    ens: {
      type: String,
      default: '',
    },
    ethAddress: {
      type: String,
      default: '',
    },
    ensData: {
      type: Object,
      default: null,
    },

    primary: {
      type: Boolean,
      default: false,
    },

    leadCapture: {
      type: Boolean,
      default: false,
    },

    web3enabled: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Microsite = model('Microsite', micrositeSchema);
module.exports = Microsite;
