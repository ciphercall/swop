const { Schema, model } = require('mongoose');

const socialSmallSchema = new Schema(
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
      default: '',
    },
    group: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const SocialSmall = model('SocialSmall', socialSmallSchema);
module.exports = SocialSmall;
