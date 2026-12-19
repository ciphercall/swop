const { Schema, model } = require('mongoose');

const connectionSchema = new Schema(
  {
    childId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    date: Date,
    lat: Number,
    lng: Number,
    address: String,
    rank: Number,
  },
  { timestamps: true }
);

const DefaultConnection = model('DefaultConnection', connectionSchema);
module.exports = DefaultConnection;
