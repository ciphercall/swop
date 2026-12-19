const { Schema, model } = require('mongoose');

const campaignSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
    },
    actionKey: {
      type: String,
      unique: true,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    maxAllocatePoints: {
      type: Number,
      default: null,
    },
    totalClaimPoints: {
      type: Number,
      default: null,
    },
    pointsList: [
      {
        title: {
          type: String,
          unique: true,
        },
        pointValue: {
          type: Number,
          required: true,
        },
        isActive: {
          type: Boolean,
          default: true,
        },
      },
    ],
  },
  { timestamps: true }
);

const Campaign = model('Campaign', campaignSchema);
module.exports = Campaign;
