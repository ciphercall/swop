// models/UserNFT.js

const { Schema, model } = require("mongoose");

const userNFTSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    nftTemplateLocalId: {
      type: Schema.Types.ObjectId,
      ref: "NFTTemplateLocal",
      required: true,
    },
    wallet: {
      type: String,
      required: true,
      validate: {
        validator: function (value) {
          const ethRegex = /^[0-9a-fA-F]{40}$/;
          const solRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
          return ethRegex.test(value) || solRegex.test(value);
        },
        message:
          "Invalid wallet address. Must be a valid Ethereum or Solana address.",
      },
    },
    minted: {
      type: Number,
      default: 0, // Optional field to count NFT mints
    },
  },
  { timestamps: true }
);

const UserNFT = model("UserNFT", userNFTSchema);
module.exports = UserNFT;
