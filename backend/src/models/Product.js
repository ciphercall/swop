const { Schema, model } = require('mongoose');

const productSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      required: true,
      max: 500,
    },
    price: {
      type: Number,
      required: true,
    },
    description: {
      type: String,
      required: true,
      max: 500,
      min: 5,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    paymentUrl: {
      type: String,
      required: true,
    },
    totalTap: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
  },
  { timestamps: true }
);

const Product = model('Product', productSchema);
module.exports = Product;
