const { Schema, model, models } = require('mongoose');

// Define schemas for the specific post types
const transactionSchema = new Schema(
  {
    transaction_type: {
      type: String,
      enum: ['nft', 'swap', 'token'],
      required: true,
    }, // nft, swap, token
    sender_ens: { type: String },
    sender_wallet_address: { type: String, required: true },
    receiver_ens: { type: String },
    receiver_wallet_address: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    transaction_hash: { type: String },
    image: { type: String, default: null },
    name: { type: String, default: null },
    nft_address: { type: String, default: null },
  },
  { timestamps: true }
);

const connectionSchema = new Schema(
  {
    connectedSmartsiteId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
      required: true,
    },
    connectedSmartsiteName: { type: String, required: true },
  },
  { timestamps: true }
);

const smartsiteSchema = new Schema(
  {
    publicProfileLink: { type: String, required: true },
    smartsiteImage: { type: String },
  },
  { timestamps: true }
);

const ensClaimSchema = new Schema(
  {
    claimEnsName: { type: String, required: true },
  },
  { timestamps: true }
);

const joiningDateSchema = new Schema(
  {
    userEmail: { type: String, required: true },
  },
  { timestamps: true }
);

const mintingSchema = new Schema(
  {
    walletEnsName: { type: String, required: true },
    title: { type: String, required: true },
    image: { type: String, required: true },
    link: { type: String, required: true },
    price: { type: String, required: true },
  },
  { timestamps: true }
);

const redeemSchema = new Schema(
  {
    redeemName: { type: String, required: true },
    symbol: { type: String, required: true },
    network: { type: String, required: true },
    link: { type: String, required: true },
    amount: { type: Number, required: true },
    mintLimit: { type: Number, required: true },
    tokenImgUrl: { type: String, required: true },
    poolId: { type: String },
  },
  { timestamps: true }
);

const postSchema = new Schema(
  {
    title: { type: String },
    post_content: [
      {
        type: { type: String, required: true, enum: ['image', 'video'] },
        src: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

// Function to get the model or create it if it doesn't exist
function getModel(modelName, schema) {
  return models[modelName] || model(modelName, schema);
}

// Main FeedPost schema with dynamic content
const feedPostSchema = new Schema(
  {
    smartsiteId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    smartsiteUserName: {
      type: String,
    },
    smartsiteEnsName: {
      type: String,
    },
    smartsiteProfilePic: {
      type: String,
    },
    postType: {
      type: String,
      enum: [
        'transaction',
        'connection',
        'smartsite',
        'ensClaim',
        'joiningDate',
        'minting',
        'post',
        'redeem',
      ],
      required: true,
    },
    content: {
      type: Schema.Types.Mixed, // Content will be a mixed type based on postType
      required: true,
    },
    commentCount: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },
    repostCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Dynamically validate content based on postType
feedPostSchema.pre('validate', function (next) {
  let validationError;
  const content = this.content;

  // Dynamically validate the content based on postType
  switch (this.postType) {
    case 'transaction':
      validationError = new (getModel('Transaction', transactionSchema))(
        content
      ).validateSync();
      break;
    case 'connection':
      validationError = new (getModel('Connection', connectionSchema))(
        content
      ).validateSync();
      break;
    case 'smartsite':
      validationError = new (getModel('Smartsite', smartsiteSchema))(
        content
      ).validateSync();
      break;
    case 'ensClaim':
      validationError = new (getModel('EnsClaim', ensClaimSchema))(
        content
      ).validateSync();
      break;
    case 'joiningDate':
      validationError = new (getModel('JoiningDate', joiningDateSchema))(
        content
      ).validateSync();
      break;
    case 'minting':
      validationError = new (getModel('Minting', mintingSchema))(
        content
      ).validateSync();
      break;
    case 'redeem':
      validationError = new (getModel('Redeem', redeemSchema))(
        content
      ).validateSync();
      break;
    case 'post':
      validationError = new (getModel('Post', postSchema))(
        content
      ).validateSync();
      break;
    default:
      validationError = new Error('Invalid postType');
  }

  if (validationError) {
    return next(validationError);
  }
  next();
});

// Custom validation for title or post_content
postSchema.pre('validate', function (next) {
  if (!this.title && (!this.post_content || this.post_content.length === 0)) {
    return next(
      new Error(
        "Either 'title' or at least one item in 'post_content' is required."
      )
    );
  }
  next();
});

// Create the FeedPost model
const FeedPost = model('FeedPost', feedPostSchema);

module.exports = FeedPost;
