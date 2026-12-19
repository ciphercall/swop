const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  token: {
    type: String,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  // Additional session fields, such as IP address, device fingerprint, etc.
});

const SessionWeb = mongoose.model('SessionWeb', sessionSchema);

module.exports = SessionWeb;
