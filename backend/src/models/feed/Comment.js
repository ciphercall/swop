const { Schema, model } = require('mongoose');

const feedPostCommentSchema = new Schema(
  {
    postId: {
      type: Schema.Types.ObjectId,
      ref: 'FeedPost',
      required: true,
    },
    smartsiteId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
      required: true,
    },
    smartsiteName: {
      type: String,
      required: true,
    },
    smartsiteEns: {
      type: String,
      required: true,
    },
    smartsiteProfileImage: {
      type: String,
      default: '',
    },
    commentText: {
      type: String,
      required: true,
    },
    commentMedia: {
      title: { type: String },
      postContent: [
        {
          type: { type: String },
          src: { type: String },
        },
      ],
    },
    likeCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

// Add a pre-validation hook to ensure either commentText or commentMedia exists
// feedPostCommentSchema.pre('validate', function (next) {
//   if (
//     !this.commentText &&
//     (!this.commentMedia || this.commentMedia.length === 0)
//   ) {
//     return next(
//       new Error('Either commentText or commentMedia must be provided.')
//     );
//   }
//   next();
// });

// Create the FeedPostComment model
const FeedPostComment = model('FeedPostComment', feedPostCommentSchema);

module.exports = FeedPostComment;
