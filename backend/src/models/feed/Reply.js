const { Schema, model } = require('mongoose');

const replyCommentSchema = new Schema(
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
    commentId: {
      type: Schema.Types.ObjectId,
      ref: 'FeedPostComment',
      required: true,
    },
    parentReplyId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    smartsiteName: {
      type: String,
      required: true,
    },
    smartsiteEns: {
      type: String,
      required: true,
    },
    smartsiteImage: {
      type: String,
      default: '',
    },
    replyText: {
      type: String,
    },
    replyMedia: [
      {
        type: String,
      },
    ],
    likeCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

// Add a pre-validation hook to ensure either commentText or commentMedia exists
replyCommentSchema.pre('validate', function (next) {
  if (!this.replyText && (!this.replyMedia || this.replyMedia.length === 0)) {
    return next(new Error('Reply content must be provided.'));
  }
  next();
});

// Create the FeedPostComment model
const ReplyComment = model('ReplyComment', replyCommentSchema);

module.exports = ReplyComment;
