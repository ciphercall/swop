const { Schema, model } = require('mongoose');

const infoBarSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    buttonName: {
      type: String,
      default: '',
    },

    title: {
      type: String,
      required: true,
      max: 1500,
      min: 3,
    },
    link: {
      type: String,
      required: true,
      max: 1500,
    },
    description: {
      type: String,
      required: true,
      max: 1500,
    },
    iconName: {
      type: String,
      default: '',
    },
    iconPath: {
      type: String,
      default: '',
    },
    totalTap: {
      type: Number,
      default: 0,
    },
    group: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const InfoBar = model('InfoBar', infoBarSchema);
module.exports = InfoBar;
