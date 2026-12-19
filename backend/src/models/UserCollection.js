const { Schema, model } = require('mongoose');

const userCollectionSchema = new Schema(
  {
    collectionId: {
      type: String,
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User', // Referencing the User model
      required: true,
    },
    wallet: {
      type: String,
      required: true, // Change to `false` if optional
      validate: {
        validator: function (value) {
          // Validate both Ethereum (40 hex chars) and Solana (Base58, 32-44 chars)
          const ethRegex = /^[0-9a-fA-F]{40}$/; // Ethereum wallet regex
          const solRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/; // Solana wallet regex
          return ethRegex.test(value) || solRegex.test(value);
        },
        message: 'Invalid wallet address. Must be a valid Ethereum or Solana address.',
      },
    },
  },
  { timestamps: true } // Adds createdAt and updatedAt fields automatically
);

const UserCollection = model('UserCollection', userCollectionSchema);
module.exports = UserCollection;
