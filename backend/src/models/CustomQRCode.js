const { Schema, model } = require('mongoose');

const customQRCodeSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    data: {
      type: String,
      required: true,
    },
    qrCodeUrl: {
      type: String,
      required: true,
    },
    qrDotColor: {
      type: String,
      required: true,
    },
    qrCodeSvgName: {
      type: String,
      required: true,
    },
    overLayImage: {
      type: String,
      required: true,
    },
    backgroundColor: {
      type: String,
      required: true,
    },
    dotsOptions: {
      dotType: { type: String, required: true },
      color: { type: String, required: true },
    },
    cornersSquareOptions: {
      squareType: { type: String, required: true },
      color: { type: String, required: true },
    },
    cornersDotOptions: {
      dotType: { type: String, required: true },
      color: { type: String, required: true },
    },
  },
  { timestamps: true }
);

const CustomQRCode = model('CustomQRCode', customQRCodeSchema);
module.exports = CustomQRCode;
