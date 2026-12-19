// models/NFTTemplateLocal.js

const { Schema, model } = require("mongoose");

const nftTemplateLocalSchema = new Schema(
  {
    // Exclude collectionId and templateId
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
      match: /^https?:\/\/[^\s/$.?#].[^\s]*$/,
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
    // nftType now references the NFTType model
    nftType: {
      type: Schema.Types.ObjectId,
      ref: "NFTType",
      required: true,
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
          url: {
            type: String,
            required: true,
            match: /^https?:\/\/[^\s/$.?#].[^\s]*$/,
          },
          name: {
            type: String,
            required: true,
            minlength: 1,
          },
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
    // Subscription-specific fields (optional)
    startDate: {
      type: Date,
    },
    endDate: {
      type: Date,
    },
    royaltyPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },
    wallet: {
      type: String,
      required: true,
      validate: {
        validator: function (value) {
          // Validate both Ethereum (40 hex chars) and Solana (Base58, 32-44 chars)
          const ethRegex = /^[0-9a-fA-F]{40}$/;
          const solRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
          return ethRegex.test(value) || solRegex.test(value);
        },
        message:
          "Invalid wallet address. Must be a valid Ethereum or Solana address.",
      },
    },
  },
  { timestamps: true }
);

const NFTTemplateLocal = model("NFTTemplateLocal", nftTemplateLocalSchema);
module.exports = NFTTemplateLocal;
