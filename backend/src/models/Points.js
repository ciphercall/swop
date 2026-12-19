const { Schema, model } = require('mongoose');

const pointsSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
    },
    availablePoints: {
      // currently how many points available for a user
      type: Number,
      default: 0,
    },
    totalEarnedPoints: {
      // total amount of points earned by a user
      type: Number,
      default: 0,
    },
    withdrawPoints: {
      // total withdraw point by a user
      type: Number,
      default: 0,
    },
    activity: [
      {
        campaiginId: {
          type: Schema.Types.ObjectId,
          ref: 'Campaign',
        },
        pointType: {
          type: String,
          required: true,
        },
        pointValue: {
          type: Number,
          default: 0,
        },
        userId: {
          type: String,
        },
        feedPostId: {
          type: String,
          validate: {
            validator: function (value) {
              // If pointType is 'feedpost', feedPostId must be present
              if (
                this.pointType === 'Receiving a Like on Your Feed' &&
                !value
              ) {
                return false;
              }
              return true;
            },
            message: 'feedPostId is required when pointType is "feedpost".',
          },
        },
      },
    ],
  },
  { timestamps: true }
);

const Points = model('Points', pointsSchema);
module.exports = Points;
