const { Schema, model } = require("mongoose");

const userCartSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User", // Assuming there is a User model
      required: true,
    },
    collectionId: {
      type: String,
      required: true,
    },
    templateId: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1, // Minimum quantity should be 1
      default: 1,
    },
  },
  { timestamps: true }
);

const UserCart = model("UserCart", userCartSchema);
module.exports = UserCart;
