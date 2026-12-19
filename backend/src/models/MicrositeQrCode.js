const { Schema, model } = require('mongoose');

const micrositeQRCodeSchema = new Schema(
  {
    microsite: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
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
  },
  { timestamps: true }
);

const MicrositeQRCode = model('MicrositeQRCode', micrositeQRCodeSchema);
module.exports = MicrositeQRCode;
