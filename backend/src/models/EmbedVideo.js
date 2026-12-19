const { Schema, model } = require('mongoose');

const embedVideoSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    videoUrl: {
      type: String,
      required: true,
    },
    type: {
      enum: [
        'youtube',
        'twitch',
        'tiktok',
        'instagram',
        'spotify',
        'twitter',
        'livepeer',
        'rumble',
        'streamable',
        'x',
      ],
      type: String,
      default: 'youtube',
    },
    totalTap: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const EmbedVideo = model('EmbedVideo', embedVideoSchema);
module.exports = EmbedVideo;
