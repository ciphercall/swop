const { Schema, model } = require("mongoose");

const nftTypeSchema = new Schema(
  {
    // The NFT type identifier (must be one of the six allowed values)
    nftType: {
      type: String,
      required: true,
      enum: ["collectible", "subscription", "membership", "menu", "coupon", "phygital"],
      unique: true, // Ensure each type is only stored once
    },
    // A detailed description of the NFT type
    description: {
      type: String,
      required: false,
      maxlength: 500,
    },
    // An image URL (with basic URI validation) representing the NFT type
    image: {
      type: String,
      required: false,
      match: /^https?:\/\/[^\s/$.?#].[^\s]*$/,
    },
    // You can add more configuration fields here if needed.
  },
  { timestamps: true } // Automatically adds createdAt and updatedAt fields
);

const NFTType = model("NFTType", nftTypeSchema);
module.exports = NFTType;
