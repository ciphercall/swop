const { Schema, model } = require('mongoose');

const connectionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    pId: [
      {
        _id: Schema.Types.ObjectId,
        date: Date,
        lat: Number,
        lng: Number,
        address: String,
      },
    ],
    cId: [
      {
        _id: Schema.Types.ObjectId,
        date: Date,
        lat: Number,
        lng: Number,
        address: String,
      },
    ],
    followers: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Microsite',
      },
    ],
  },
  { timestamps: true }
);

const Connection = model('Connection', connectionSchema);
module.exports = Connection;
