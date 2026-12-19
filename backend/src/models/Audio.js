const { Schema, model } = require('mongoose');

const audioSchema = new Schema(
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
    },
    coverPhoto: {
      type: String,
      required: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    totalTap: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Audio = model('Audio', audioSchema);
module.exports = Audio;
