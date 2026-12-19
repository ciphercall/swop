const { Schema, model } = require('mongoose');

const blogSchema = new Schema(
  {
    micrositeId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
    },
    active: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      required: true,
      max: 200,
      min: 3,
    },
    headline: {
      type: String,
      required: true,
      max: 200,
      min: 3,
    },
    description: {
      type: String,
      required: true,
      max: 500,
      min: 3,
    },
    image: {
      type: String,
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

const Blog = model('Blog', blogSchema);
module.exports = Blog;
