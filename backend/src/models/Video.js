const { Schema, model } = require('mongoose');

const videoSchema = new Schema(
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
    },
    link: {
      type: String,
      default: '',
    },
    totalTap: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Video = model('Video', videoSchema);
module.exports = Video;
