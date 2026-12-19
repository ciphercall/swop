const express = require('express');

const router = express.Router();
const { feedController } = require('../../controllers/v1');
// const { verifyApp } = require('../../middlewares/auth');

// router.use(verifyApp);

//user feed
router
  .route('/user/connect/:userId')
  .get(feedController.getConnectedFeedPostByUserid);

// router
//   .route('/user/withLikedStatus/connect/:userId')
//   .get(feedController.getConnectedFeedPostWithLikedStatusByUserid);
//main feed
router.route('/').post(feedController.createFeedPost);
router.route('/').get(feedController.getFeedPosts);
router.route('/:id').get(feedController.getFeedPost);
router.route('/:id').delete(feedController.deleteFeed);
router.route('/smartsite/:id').get(feedController.getFeedPostBySmartsiteId);
router.route('/user/:id').get(feedController.getUserFeedPost);

//feed comment
router.route('/comment').post(feedController.createFeedComment);
router.route('/comment/:postId').get(feedController.getCommentsByPostId);
router.route('/comment/:id').patch(feedController.updateFeedComment);
router.route('/comment/:id').delete(feedController.deleteFeedComment);

//comment reply
router.route('/reply').post(feedController.createCommentReply);
router.route('/reply/:id').patch(feedController.updateCommentReply);
router.route('/reply/:id').delete(feedController.deleteCommentReply);

//reaction
router.route('/reaction').post(feedController.createReaction);
router.route('/remove-reaction').post(feedController.deleteReactionV2);
router.route('/reaction/:id').delete(feedController.deleteReaction);

router.route('/:postId/like-status').get(feedController.fetchPostLikeStatus);
router
  .route('/transaction/:smartsiteId')
  .get(feedController.getTransactionFeedBySmartsiteId);

module.exports = router;
