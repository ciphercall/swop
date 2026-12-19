const { Schema, model } = require("mongoose");

const orderSchema = new Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true, // Ensure orderId is unique
    },
    customerName: {
      type: String, // Customer's name
      required: true,
    },
    customerEmail: {
      type: String, // Customer's email
      required: true,
      match: [/.+@.+\..+/, "Please fill a valid email address"], // Email format validation
    },
    customerPhone: {
      type: String, // Customer's phone number
      required: true,
      match: [/^\+?\d{10,15}$/, "Please fill a valid phone number"], // Phone number validation
    },
    customerShippingAddress: {
      type: String, // Customer's shipping address
      required: true,
    },
    collectionId: {
      type: String, // Collection ID related to the order
      required: true,
    },
    mintedNfts: [
      {
        templateId: {
          type: String, // Template ID associated with the NFT
          required: true,
        },
        mintResult: {
          id: {
            type: String, // Minted NFT ID
            required: true,
          },
          onChain: {
            status: {
              type: String, // On-chain status (e.g., 'pending', 'success')
              required: true,
              enum: ["pending", "success", "failed"], // Allowed values
            },
            chain: {
              type: String, // Blockchain name
              required: true,
              enum: ["solana", "ethereum"], // Supported blockchains
            },
          },
          actionId: {
            type: String, // Action ID related to the NFT minting
            required: true,
          },
        },
      },
    ],
    totalPriceOfNFTs: {
      type: Number, // Total price of all NFTs in the order
      required: true,
      min: 0, // Price must be a non-negative number
    },
    orderDate: {
      type: Date, // Order date
      required: true,
      default: Date.now, // Default value to the current date and time
    },
    deliveryStatus: {
      type: String,
      required: true,
      enum: ["Not Initiated", "In Progress", "Completed", "Cancelled"], // Enum for delivery statuses
      default: "Not Initiated", // Default delivery status
    },
    edited: {
      type: Boolean,
      default: false, // Default to false
    },
  },
  { timestamps: true } // Adds createdAt and updatedAt fields automatically
);

// Add indexes for performance
orderSchema.index({ orderId: 1 });
orderSchema.index({ customerEmail: 1 });

const Order = model("Order", orderSchema);
module.exports = Order;
