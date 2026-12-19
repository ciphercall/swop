const { Schema, model } = require("mongoose");

const marketPlaceSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: "Microsite",
      required: true,
    },
    collectionId: {
        type: String, // Changed to simple string
        required: true,
    },
    templateId: {
      type: String,
      required: true,
    },
    itemName: {
      type: String,
      required: true,
      max: 1500,
      min: 3,
    },
    itemImageUrl: {
      type: String,
      required: true,
      default: "",
    },
    itemDescription: {
      type: String,
      required: true,
      max: 1500,
    },
    itemPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    itemCategory: {
      type: String,
      required: true,
      default: "Uncategorized",
    },
  },
  { timestamps: true }
);

const MarketPlace = model("MarketPlace", marketPlaceSchema);
module.exports = MarketPlace;
