const { Schema, model } = require('mongoose');

const socialLargeSchema = new Schema(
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
    value: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    totalTap: {
      type: Number,
      default: 0,
    },
    iconName: {
      type: String,
      required: true,
    },
    iconPath: {
      type: String,
    },
    group: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const SocialLarge = model('SocialLarge', socialLargeSchema);
module.exports = SocialLarge;
