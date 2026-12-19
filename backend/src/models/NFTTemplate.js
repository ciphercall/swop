const { Schema, model } = require("mongoose");

const nftTemplateSchema = new Schema(
  {
    collectionId: {
      type: String,
      required: true,
    },
    templateId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      minlength: 3,
      maxlength: 50,
    },
    description: {
      type: String,
      required: true,
      maxlength: 500,
    },
    image: {
      type: String,
      required: true,
      match: /^https?:\/\/[^\s/$.?#].[^\s]*$/, // URI validation
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    supplyLimit: {
      type: Number,
      required: true,
      min: 1,
    },
    nftType: {
      type: String,
      required: true,
      enum: ["collectible", "subscription", "membership", "menu", "coupon", "phygital"],
    },
    recipientAddress: {
      type: String,
      required: false,
    },
    currency: {
      type: String,
      required: true,
      enum: ["usdc", "sol"],
    },
    benefits: {
      type: [String],
      required: false,
      validate: {
        validator: (arr) => arr.every((str) => str.length <= 100),
        message: "Each benefit must not exceed 100 characters.",
      },
    },
    requirements: {
      type: [String],
      required: false,
      validate: {
        validator: (arr) => arr.every((str) => str.length <= 100),
        message: "Each requirement must not exceed 100 characters.",
      },
    },    
    content: {
      type: [
        {
          url: { type: String, required: true, match: /^https?:\/\/[^\s/$.?#].[^\s]*$/ },
          name: { type: String, required: true, minlength: 1 },
          type: { type: String, required: false, default: "" },
        },
      ],
      required: false,
      default: [],
    },
    enableCreditCard: {
      type: Boolean,
      required: false,
      default: false,
    },
    verifyIdentity: {
      type: Boolean,
      required: false,
      default: false,
    },
    limitQuantity: {
      type: Boolean,
      required: false,
      default: false,
    },
    // Subscription-specific fields
    startDate: {
      type: Date,
      required: function () {
        return this.nftType === "subscription";
      },
    },
    endDate: {
      type: Date,
      required: function () {
        return this.nftType === "subscription";
      },
    },
    royaltyPercentage: {
      type: Number,
      required: function () {
        return this.nftType === "subscription" || this.nftType === "membership";
      },
      min: 0,
      max: 100,
    },
    wallet: {
      type: String,
      required: true, // Wallet is always required
      validate: {
        validator: function (value) {
          // Validate both Ethereum (40 hex chars) and Solana (Base58, 32-44 chars)
          const ethRegex = /^[0-9a-fA-F]{40}$/; // Ethereum wallet regex
          const solRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/; // Solana wallet regex
          return ethRegex.test(value) || solRegex.test(value);
        },
        message: "Invalid wallet address. Must be a valid Ethereum or Solana address.",
      },
    },
  },
  { timestamps: true }
);

const NFTTemplate = model("NFTTemplate", nftTemplateSchema);
module.exports = NFTTemplate;
