const { Schema, model } = require('mongoose');

const contactSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    name: {
      type: String,
      required: true,
      max: 500,
      min: 3,
    },
    mobileNo: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      default: '',
      max: 500,
    },
    websiteUrl: {
      type: String,
      default: '',
      max: 500,
    },
    totalTap: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Contact = model('Contact', contactSchema);
module.exports = Contact;
