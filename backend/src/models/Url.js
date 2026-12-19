const { Schema, model } = require('mongoose');

const urlSchema = new Schema(
  {
    currentUrl: {
      type: String,
      required: true,
    },
    originalUrl: {
      type: String,
      required: true,
    },
    slug: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const Url = model('Url', urlSchema);

module.exports = Url;
