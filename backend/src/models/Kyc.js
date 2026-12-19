const { Schema, model } = require('mongoose');

const kycSchema = new Schema(
  {
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    id: {
      type: String,
      required: true,
      unique: true,
    },
    customer_id: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
    },
    full_name: {
      type: String,
      required: true,
    },
    kyc_link: {
      type: String,
      required: true,
    },
    kyc_status: {
      type: String,
      default: 'not_started',
    },
    persona_inquiry_type: {
      type: String,
      required: true,
    },
    rejection_reasons: [
      {
        type: String,
      },
    ],
    tos_link: {
      type: String,
      required: true,
    },
    tos_status: {
      type: String,
      default: 'pending',
    },
    type: {
      type: String,
      required: true,
    },
    created_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true, // This will add updatedAt and createdAt fields
  }
);

const Kyc = model('Kyc', kycSchema);

module.exports = Kyc;
