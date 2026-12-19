const { Schema, model } = require('mongoose');

const ensSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    domain: {
      type: String,
      required: true,
      max: 200,
      min: 3,
    },
    ensData: {
      type: Object,
      required: true,
    },
    totalTap: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

const EnsDomain = model('EnsDomain', ensSchema);
module.exports = EnsDomain;
