const { Schema, model } = require('mongoose');

const reactionPostCommentSchema = new Schema(
  {
    postId: {
      type: Schema.Types.ObjectId,
      ref: 'FeedPost',
      required: true, // Always required since every reaction belongs to a post
    },
    smartsiteId: {
      type: Schema.Types.ObjectId,
      ref: 'Microsite',
      required: true, // User reacting
    },
    commentId: {
      type: Schema.Types.ObjectId,
      ref: 'FeedPostComment',
      default: null, // Comment reactions will have this, null for post reactions
    },
    replyId: {
      type: Schema.Types.ObjectId,
      ref: 'CommentReplay',
      default: null, // Reply reactions will have this, null for post/comment reactions
    },
    reactionType: {
      type: String,
      default: 'like', // Default reaction is "like"
    },
  },
  {
    timestamps: true,
  }
);

// // Create compound unique index based on conditions
// reactionPostCommentSchema.index(
//   { postId: 1, smartsiteId: 1, commentId: 1, replyId: 1 },
//   {
//     unique: true,
//     partialFilterExpression: {
//       replyId: { $eq: null }, // For post or comment reactions (ignore reply reactions)
//     },
//   }
// );

// reactionPostCommentSchema.index(
//   { smartsiteId: 1, commentId: 1, replyId: 1 },
//   {
//     unique: true,
//     partialFilterExpression: {
//       commentId: { $ne: null },
//       replyId: { $ne: null }, // Ensure unique reply reactions
//     },
//   }
// );

const PostReaction = model('ReactionPost', reactionPostCommentSchema);

module.exports = PostReaction;
