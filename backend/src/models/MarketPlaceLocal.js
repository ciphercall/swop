const { Schema, model } = require("mongoose");

const marketPlaceLocalSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: "Microsite",
      required: true,
    },
    // Removed collectionId field for local-only architecture
    templateId: {
      type: String,
      required: true,
    },
    itemName: {
      type: String,
      required: true,
      minlength: 3,
      maxlength: 1500,
    },
    itemImageUrl: {
      type: String,
      required: true,
      default: "",
    },
    itemDescription: {
      type: String,
      required: true,
      maxlength: 1500,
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
    active: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const MarketPlaceLocal = model("MarketPlaceLocal", marketPlaceLocalSchema);
module.exports = MarketPlaceLocal;
