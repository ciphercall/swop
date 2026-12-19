const { Schema, model } = require('mongoose');

const qrcodeNfcSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
      default: null,
    },
    qrcodeID: {
      type: String,
      required: true,
    },
    qrcodeUrl: {
      type: String,
      required: true,
    },
    micrositeUrl: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

const QrcodeNFC = model('QrcodeNfc', qrcodeNfcSchema);
module.exports = QrcodeNFC;
