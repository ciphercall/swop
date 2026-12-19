const { default: mongoose } = require('mongoose');
const { User, Microsite } = require('../../models');
const Connection = require('../../models/Connection');
const FeedPostComment = require('../../models/feed/Comment');
const FeedPost = require('../../models/feed/Post');
const PostReaction = require('../../models/feed/Reaction');
const ReplyComment = require('../../models/feed/Reply');
const catchAsync = require('../../utils/catchAsync');

const createFeedPost = catchAsync(async (req, res) => {
  const feedData = req.body;
  // console.log('feed data', feedData);
  if (
    feedData.postType === 'post' &&
    feedData.content.title === '' &&
    feedData.content.post_content.length === 0
  ) {
    return res.status(405).json({
      //   redisCache: Boolean(updateCache),
      state: 'not-allowed',
      message: 'User not allowed to create feed post',
    });
  }

  const smartsiteId = req.body.smartsiteId;

  const smartsiteData = await Microsite.findById(smartsiteId);

  req.body.smartsiteUserName = smartsiteData.name;
  req.body.smartsiteEnsName = smartsiteData.ens;
  req.body.smartsiteProfilePic = smartsiteData.profilePic;

  const feed = new FeedPost(req.body);
  const saveFeedPost = await feed.save();

  return res.status(200).json({
    //   redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully create feed post',
    data: saveFeedPost,
  });
});

const getFeedPosts = catchAsync(async (req, res) => {
  const data = await FeedPost.find({});
  return res.status(200).json({
    state: 'success',
    message: 'Successfully get feed post',
    data: data,
  });
});

const getFeedPost = catchAsync(async (req, res) => {
  const id = req.params.id;
  const data = await FeedPost.findById(id);

  return res.status(200).json({
    //   redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully get feed post',
    data: data,
  });
});

// const getConnectedFeedPostByUserid = catchAsync(async (req, res) => {
//   const id = req.params.userId;

//   // Get the page and limit from the query params, and set default values
//   const page = parseInt(req.query.page) || 1;
//   const limit = parseInt(req.query.limit) || 10; // Default limit is 10

//   // Calculate the number of items to skip based on the current page
//   const skip = (page - 1) * limit;

//   // Fetch the primaryMicrosite ID for the user
//   const primaryMicrositeObj = await User.findById(id).select({
//     primaryMicrosite: 1,
//   });

//   const primaryMicrosite = primaryMicrositeObj.primaryMicrosite.toString();

//   // Fetch connection data and gather connection IDs
//   const connectionData = await Connection.findOne({ userId: id }).select({
//     cId: 1,
//   });

//   // Combine unique connection IDs with primaryMicrosite
//   const uniqueIds = [
//     ...new Set([
//       primaryMicrosite, // Add primaryMicrosite
//       ...connectionData.cId.map((item) => item._id.toString()),
//     ]),
//   ];

//   // Fetch total number of feed posts (before pagination)
//   const totalItems = await FeedPost.countDocuments({
//     smartsiteId: { $in: uniqueIds },
//   });

//   // Fetch the paginated data
//   const data = await FeedPost.find({ smartsiteId: { $in: uniqueIds } })
//     .populate({
//       path: 'smartsiteId',
//       select: 'name profilePic ens', // Select only the desired fields
//     })
//     .sort({ createdAt: -1 })
//     .skip(skip)
//     .limit(limit);

//   return res.status(200).json({
//     state: 'success',
//     message: 'Successfully fetched feed posts',
//     data: data,
//     uniqIds: uniqueIds,
//     primaryMicrosite: primaryMicrosite,
//     pagination: {
//       currentPage: page,
//       totalPages: Math.ceil(totalItems / limit),
//       totalItems: totalItems,
//     },
//   });
// });

// const getConnectedFeedPostWithLikedStatusByUserid = catchAsync(
//   async (req, res) => {
//     const userId = req.params.userId;

//     // Get the page and limit from the query params
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10; // Default limit is 10
//     const skip = (page - 1) * limit;

//     // Fetch the primaryMicrosite ID for the user
//     const user = await User.findById(userId).select({ primaryMicrosite: 1 });
//     if (!user || !user.primaryMicrosite) {
//       return res
//         .status(404)
//         .json({ state: 'error', message: 'User not found' });
//     }

//     const primaryMicrosite = user.primaryMicrosite.toString();

//     // Fetch connection data and gather connection IDs
//     const connection = await Connection.findOne({ userId }).select({ cId: 1 });
//     const connectionIds =
//       connection?.cId.map((item) => item._id.toString()) || [];

//     // Combine primaryMicrosite and unique connection IDs
//     const uniqueIds = [...new Set([primaryMicrosite, ...connectionIds])];

//     // Aggregate query to fetch posts along with reaction data
//     const posts = await FeedPost.aggregate([
//       // Match posts by connected smartsite IDs
//       {
//         $match: {
//           smartsiteId: {
//             $in: uniqueIds.map((id) => mongoose.Types.ObjectId(id)),
//           },
//         },
//       },

//       // Sort by creation date (newest first)
//       { $sort: { createdAt: -1 } },

//       // Pagination
//       { $skip: skip },
//       { $limit: limit },

//       // Populate smartsite details
//       {
//         $lookup: {
//           from: 'microsites', // Microsite collection name
//           localField: 'smartsiteId',
//           foreignField: '_id',
//           as: 'smartsiteDetails',
//         },
//       },
//       { $unwind: '$smartsiteDetails' },

//       // Check if the user's primaryMicrosite has liked this post
//       {
//         $lookup: {
//           from: 'reactionposts', // ReactionPost collection name
//           let: { postId: '$_id' },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ['$postId', '$$postId'] },
//                     {
//                       $eq: [
//                         '$smartsiteId',
//                         mongoose.Types.ObjectId(primaryMicrosite),
//                       ],
//                     },
//                   ],
//                 },
//               },
//             },
//             { $limit: 1 }, // Only need one reaction to determine if liked
//           ],
//           as: 'reactions',
//         },
//       },

//       // Add an `isLiked` field
//       {
//         $addFields: {
//           isLiked: { $gt: [{ $size: '$reactions' }, 0] },
//         },
//       },

//       // Project only the necessary fields
//       {
//         $project: {
//           _id: 1,
//           title: 1,
//           content: 1,
//           smartsiteId: 1,
//           smartsiteDetails: {
//             name: 1,
//             profilePic: 1,
//             ens: 1,
//           },
//           commentCount: 1,
//           likeCount: 1,
//           repostCount: 1,
//           viewsCount: 1,
//           isLiked: 1,
//           createdAt: 1,
//         },
//       },
//     ]);

//     // Fetch total count for pagination
//     const totalItems = await FeedPost.countDocuments({
//       smartsiteId: { $in: uniqueIds },
//     });

//     // Response
//     return res.status(200).json({
//       state: 'success',
//       message: 'Successfully fetched feed posts',
//       data: posts,
//       uniqIds: uniqueIds,
//       primaryMicrosite,
//       pagination: {
//         currentPage: page,
//         totalPages: Math.ceil(totalItems / limit),
//         totalItems,
//       },
//     });
//   }
// );
const getConnectedFeedPostByUserid = catchAsync(async (req, res) => {
  const userId = req.params.userId;

  // Get the page and limit from the query params
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Fetch the primaryMicrosite ID for the user
  const user = await User.findById(userId).select({ primaryMicrosite: 1 });
  if (!user || !user.primaryMicrosite) {
    return res.status(404).json({ state: 'error', message: 'User not found' });
  }

  const primaryMicrosite = user.primaryMicrosite.toString();

  // Fetch connection data and gather connection IDs
  const connection = await Connection.findOne({ userId }).select({ cId: 1 });
  const connectionIds =
    connection?.cId.map((item) => item._id.toString()) || [];

  // Combine primaryMicrosite and unique connection IDs
  const uniqueIds = [...new Set([primaryMicrosite, ...connectionIds])];

  // Aggregate query to fetch posts along with reaction data
  const posts = await FeedPost.aggregate([
    // Match posts by connected smartsite IDs
    {
      $match: {
        smartsiteId: {
          $in: uniqueIds.map((id) => mongoose.Types.ObjectId(id)),
        },
      },
    },

    // Sort by creation date (newest first)
    { $sort: { createdAt: -1 } },

    // Pagination
    { $skip: skip },
    { $limit: limit },

    // Populate smartsite details
    {
      $lookup: {
        from: 'microsites', // Microsite collection name
        localField: 'smartsiteId',
        foreignField: '_id',
        as: 'smartsiteId',
      },
    },
    { $unwind: '$smartsiteId' },

    // Check if the user's primaryMicrosite has liked this post
    {
      $lookup: {
        from: 'reactionposts', // ReactionPost collection name
        let: { postId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$postId', '$$postId'] },
                  {
                    $eq: [
                      '$smartsiteId',
                      mongoose.Types.ObjectId(primaryMicrosite),
                    ],
                  },
                ],
              },
            },
          },
          { $limit: 1 }, // Only need one reaction to determine if liked
        ],
        as: 'reactions',
      },
    },

    // Add an `isLiked` field
    {
      $addFields: {
        isLiked: { $gt: [{ $size: '$reactions' }, 0] },
      },
    },

    // Project only the required fields
    {
      $project: {
        _id: 1,
        smartsiteId: {
          _id: 1,
          name: 1,
          profilePic: 1,
          ens: 1,
        },
        userId: 1,
        smartsiteUserName: 1,
        smartsiteEnsName: 1,
        smartsiteProfilePic: 1,
        postType: 1,
        content: 1,
        commentCount: 1,
        likeCount: 1,
        repostCount: 1,
        viewsCount: 1,
        createdAt: 1,
        updatedAt: 1,
        __v: 1,
        isLiked: 1, // Include the new `isLiked` field
      },
    },
  ]);

  // Fetch total count for pagination
  const totalItems = await FeedPost.countDocuments({
    smartsiteId: { $in: uniqueIds },
  });

  // Response
  return res.status(200).json({
    state: 'success',
    message: 'Successfully fetched feed posts',
    data: posts,
    uniqIds: uniqueIds,
    primaryMicrosite,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    },
  });
});

const getFeedPostBySmartsiteId = catchAsync(async (req, res) => {
  const smartsiteId = req.params.id;

  // Get the page and limit from the query params
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Validate the provided smartsiteId
  if (!mongoose.Types.ObjectId.isValid(smartsiteId)) {
    return res
      .status(400)
      .json({ state: 'error', message: 'Invalid Smartsite ID' });
  }

  // Aggregate query to fetch posts along with the `isLiked` status
  const posts = await FeedPost.aggregate([
    // Match posts for the given smartsite ID
    { $match: { smartsiteId: mongoose.Types.ObjectId(smartsiteId) } },

    // Sort by creation date (newest first)
    { $sort: { createdAt: -1 } },

    // Pagination
    { $skip: skip },
    { $limit: limit },

    // Populate smartsite details
    {
      $lookup: {
        from: 'microsites', // Microsite collection name
        localField: 'smartsiteId',
        foreignField: '_id',
        as: 'smartsiteId',
      },
    },
    { $unwind: '$smartsiteId' },

    // Check if the same smartsite has liked this post
    {
      $lookup: {
        from: 'reactionposts', // ReactionPost collection name
        let: { postId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$postId', '$$postId'] },
                  {
                    $eq: ['$smartsiteId', mongoose.Types.ObjectId(smartsiteId)],
                  },
                ],
              },
            },
          },
          { $limit: 1 }, // Only need one reaction to determine if liked
        ],
        as: 'reactions',
      },
    },

    // Add an `isLiked` field
    {
      $addFields: {
        isLiked: { $gt: [{ $size: '$reactions' }, 0] },
      },
    },

    // Project only the required fields
    {
      $project: {
        _id: 1,
        smartsiteId: {
          _id: 1,
          name: 1,
          profilePic: 1,
          ens: 1,
        },
        userId: 1,
        smartsiteUserName: 1,
        smartsiteEnsName: 1,
        smartsiteProfilePic: 1,
        postType: 1,
        content: 1,
        commentCount: 1,
        likeCount: 1,
        repostCount: 1,
        viewsCount: 1,
        createdAt: 1,
        updatedAt: 1,
        __v: 1,
        isLiked: 1, // Include the `isLiked` field
      },
    },
  ]);

  // Fetch total count for pagination
  const totalItems = await FeedPost.countDocuments({ smartsiteId });

  // Response
  return res.status(200).json({
    state: 'success',
    message: 'Successfully fetched feed posts',
    data: posts,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    },
  });
});

// const getFeedPostBySmartsiteId = catchAsync(async (req, res) => {
//   const id = req.params.id;

//   // Get the page and limit from the query params, and set default values
//   const page = parseInt(req.query.page) || 1;
//   const limit = parseInt(req.query.limit) || 10; // Default limit is 10

//   // Calculate the number of items to skip based on the current page
//   const skip = (page - 1) * limit;

//   // Fetch the paginated data
//   const data = await FeedPost.find({ smartsiteId: id })
//     .populate({
//       path: 'smartsiteId',
//       select: 'name profilePic ens', // Select only the desired fields
//     })
//     .sort({ createdAt: -1 })
//     .skip(skip)
//     .limit(limit);

//   // Optionally, get the total number of documents for pagination metadata
//   const totalItems = await FeedPost.countDocuments({ smartsiteId: id });

//   return res.status(200).json({
//     state: 'success',
//     message: 'Successfully fetched feed posts',
//     data: data,
//     pagination: {
//       currentPage: page,
//       totalPages: Math.ceil(totalItems / limit),
//       totalItems: totalItems,
//     },
//   });
// });
// const getTransactionFeedBySmartsiteId = catchAsync(async (req, res) => {
//   const id = req.params.smartsiteId;

//   // Get the page and limit from the query params, and set default values
//   const page = parseInt(req.query.page) || 1;
//   const limit = parseInt(req.query.limit) || 10; // Default limit is 10

//   // Calculate the number of items to skip based on the current page
//   const skip = (page - 1) * limit;

//   // Fetch the paginated data
//   const data = await FeedPost.find({ smartsiteId: id, postType: 'transaction' })
//     .populate({
//       path: 'smartsiteId',
//       select: 'name profilePic ens', // Select only the desired fields
//     })
//     .sort({ createdAt: -1 })
//     .skip(skip)
//     .limit(limit);

//   // Get the total count of documents matching the filter criteria
//   const totalItems = await FeedPost.countDocuments({
//     smartsiteId: id,
//     postType: 'transaction',
//   });

//   return res.status(200).json({
//     state: 'success',
//     message: 'Successfully fetched feed posts',
//     data: data,
//     pagination: {
//       currentPage: page,
//       totalPages: Math.ceil(totalItems / limit),
//       totalItems: totalItems,
//     },
//   });
// });

const getTransactionFeedBySmartsiteId = catchAsync(async (req, res) => {
  const smartsiteId = req.params.smartsiteId;

  // Get the page and limit from the query params
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Validate the provided smartsiteId
  if (!mongoose.Types.ObjectId.isValid(smartsiteId)) {
    return res
      .status(400)
      .json({ state: 'error', message: 'Invalid Smartsite ID' });
  }

  // Aggregate query to fetch transactions along with the `isLiked` status
  const transactions = await FeedPost.aggregate([
    // Match transactions for the given smartsite ID
    {
      $match: {
        smartsiteId: mongoose.Types.ObjectId(smartsiteId),
        postType: 'transaction',
      },
    },

    // Sort by creation date (newest first)
    { $sort: { createdAt: -1 } },

    // Pagination
    { $skip: skip },
    { $limit: limit },

    // Populate smartsite details
    {
      $lookup: {
        from: 'microsites', // Microsite collection name
        localField: 'smartsiteId',
        foreignField: '_id',
        as: 'smartsiteId',
      },
    },
    { $unwind: '$smartsiteId' },

    // Check if the same smartsite has liked this transaction
    {
      $lookup: {
        from: 'reactionposts', // ReactionPost collection name
        let: { postId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$postId', '$$postId'] },
                  {
                    $eq: ['$smartsiteId', mongoose.Types.ObjectId(smartsiteId)],
                  },
                ],
              },
            },
          },
          { $limit: 1 }, // Only need one reaction to determine if liked
        ],
        as: 'reactions',
      },
    },

    // Add an `isLiked` field
    {
      $addFields: {
        isLiked: { $gt: [{ $size: '$reactions' }, 0] },
      },
    },

    // Project only the required fields
    {
      $project: {
        _id: 1,
        smartsiteId: {
          _id: 1,
          name: 1,
          profilePic: 1,
          ens: 1,
        },
        userId: 1,
        smartsiteUserName: 1,
        smartsiteEnsName: 1,
        smartsiteProfilePic: 1,
        postType: 1,
        content: 1,
        commentCount: 1,
        likeCount: 1,
        repostCount: 1,
        viewsCount: 1,
        createdAt: 1,
        updatedAt: 1,
        __v: 1,
        isLiked: 1, // Include the `isLiked` field
      },
    },
  ]);

  // Fetch total count for pagination
  const totalItems = await FeedPost.countDocuments({
    smartsiteId,
    postType: 'transaction',
  });

  // Response
  return res.status(200).json({
    state: 'success',
    message: 'Successfully fetched transaction feed',
    data: transactions,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    },
  });
});

const getUserFeedPost = catchAsync(async (req, res) => {
  const id = req.params.id;
  const data = await FeedPost.find({ userId: id });

  return res.status(200).json({
    state: 'success',
    message: 'Successfully get feed post',
    data: data,
  });
});

const getCommentsByPostId = async (req, res) => {
  try {
    const { postId } = req.params;
    const { page = 1, limit = 10 } = req.query; // Get pagination info from query parameters

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Find comments, limit the number of returned comments, and sort by creation time
    const comments = await FeedPostComment.find({ postId })
      .sort({ createdAt: -1 }) // Newest comments first
      .skip(skip)
      .limit(parseInt(limit))
      .populate({
        path: 'smartsiteId',
        select: 'name profilePic ens', // Select only the desired fields
      });

    // Get the total number of comments for pagination metadata
    const totalComments = await FeedPostComment.countDocuments({ postId });

    return res.status(200).json({
      totalComments,
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalComments / limit),
      comments,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server error' });
  }
};

const createFeedComment = catchAsync(async (req, res) => {
  const { postId, smartsiteId } = req.body;

  const smartsiteInfo = await Microsite.findById(smartsiteId);

  req.body.smartsiteName = smartsiteInfo.name;
  req.body.smartsiteEns = smartsiteInfo.ens;
  req.body.smartsiteProfileImage = smartsiteInfo.profilePic;

  const comment = new FeedPostComment(req.body);
  const saveComment = await comment.save();

  await FeedPost.findByIdAndUpdate(postId, {
    $inc: { commentCount: 1 },
  });

  return res.status(200).json({
    state: 'success',
    message: 'Successfully create feed post',
    data: saveComment,
  });
});

const deleteFeed = catchAsync(async (req, res) => {
  const { id } = req.params; // Feed post ID

  // Step 1: Find the post by `id` to get the `postId`
  const feed = await FeedPost.findById(id);

  if (!feed) {
    return res
      .status(404)
      .json({ state: 'not-found', message: 'Feed not found' });
  }

  const postId = feed._id;

  // Step 2: Delete the post
  await FeedPost.findByIdAndDelete(id);

  // Step 3: Delete associated comments, reactions, and replies using `postId`
  await FeedPostComment.deleteMany({ postId });
  await PostReaction.deleteMany({ postId });
  await ReplyComment.deleteMany({ postId });

  return res.status(200).json({
    state: 'success',
    message: 'Successfully deleted feed post and related data',
  });
});

const updateFeedComment = catchAsync(async (req, res) => {
  const { id } = req.params; // Assuming the comment ID comes from the URL

  const { commentText } = req.body; // The updated comment content from the request body

  // Step 1: Find the comment by its `commentId` and update its content
  const updatedComment = await FeedPostComment.findByIdAndUpdate(
    id,
    { commentText: commentText }, // Only update the `comment` field
    { new: true } // Return the updated document
  );

  if (!updatedComment) {
    return res.status(404).json({ message: 'Comment not found' });
  }

  return res.status(200).json({
    //   redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully update feed post',
    updatedComment,
  });
});

const deleteFeedComment = catchAsync(async (req, res) => {
  const { id } = req.params; // Assuming the comment ID comes from the URL

  // Step 1: Find the comment by `commentId` to get the `postId`
  const comment = await FeedPostComment.findById(id);

  if (!comment) {
    return res.status(404).json({ message: 'Comment not found' });
  }

  const postId = comment.postId;

  // Step 2: Delete the comment using `id`
  await FeedPostComment.findByIdAndDelete(id);

  // Step 3: Decrement the `commentCount` in the FeedPost collection using `postId`
  await FeedPost.findByIdAndUpdate(postId, { $inc: { commentCount: -1 } });

  return res.status(200).json({
    //   redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully delete feed post',
  });
});

const createCommentReply = catchAsync(async (req, res) => {
  const reply = new ReplyComment(req.body);
  const saveReply = await reply.save();

  return res.status(200).json({
    state: 'success',
    message: 'Successfully create comment reply',
    data: saveReply,
  });
});

const updateCommentReply = catchAsync(async (req, res) => {
  const id = req.params.id;
  const { replyText } = req.body; // The updated comment content from the request body

  // Step 1: Find the comment by its `commentId` and update its content
  const updatedComment = await ReplyComment.findByIdAndUpdate(
    id,
    { replyText: replyText }, // Only update the `comment` field
    { new: true } // Return the updated document
  );

  if (!updatedComment) {
    return res.status(404).json({ message: 'Reply not found' });
  }

  return res.status(200).json({
    //   redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully update reply',
    updatedComment,
  });
});

const deleteCommentReply = catchAsync(async (req, res) => {
  const { id } = req.params;

  await ReplyComment.findByIdAndDelete(id);

  return res.status(200).json({
    //   redisCache: Boolean(updateCache),
    state: 'success',
    message: 'Successfully delete reply',
  });
});

const fetchPostLikeStatus = catchAsync(async (req, res) => {
  const { postId } = req.params;
  const { smartsiteId } = req.query;

  const like = await PostReaction.findOne({
    postId,
    smartsiteId,
  });

  return res.status(200).json({
    liked: !!like,
  });
});

const createReaction = catchAsync(async (req, res) => {
  const postId = req.body.postId;
  const commentId = req?.body?.commentId;
  const smartsiteId = req?.body?.smartsiteId;
  const replyId = req?.body?.replyId;

  const existingReaction = await PostReaction.findOne({
    postId,
    smartsiteId,
    commentId,
    replyId,
  });

  if (existingReaction) {
    return res.status(400).json({
      state: 'error',
      message: 'You have already reacted to this post/comment/reply.',
    });
  } else {
    const reaction = new PostReaction(req.body);
    const saveReaction = await reaction.save();

    if (replyId) {
      await ReplyComment.findByIdAndUpdate(replyId, {
        $inc: { likeCount: 1 },
      });
    } else if (commentId) {
      await FeedPostComment.findByIdAndUpdate(commentId, {
        $inc: { likeCount: 1 },
      });
    } else {
      await FeedPost.findByIdAndUpdate(postId, {
        $inc: { likeCount: 1 },
      });
    }

    return res.status(200).json({
      state: 'success',
      message: 'Successfully liked!',
      data: saveReaction,
    });
  }
});

const deleteReactionV2 = catchAsync(async (req, res) => {
  const { postId, smartsiteId, commentId, replyId } = req.body;

  // console.log('ids', postId, smartsiteId, commentId, replyId);

  // Check if the reaction data exists
  const reactionData = await PostReaction.findOne({
    postId,
    smartsiteId,
    commentId,
    replyId,
  });

  if (!reactionData) {
    return res.status(404).json({ message: 'Reaction not found' });
  }

  // Ensure reactionData._id exists before trying to delete
  await PostReaction.findByIdAndDelete(reactionData._id);

  // Adjust the like count based on the type of reaction
  if (replyId) {
    await ReplyComment.findByIdAndUpdate(replyId, { $inc: { likeCount: -1 } });
  } else if (commentId) {
    await FeedPostComment.findByIdAndUpdate(commentId, {
      $inc: { likeCount: -1 },
    });
  } else {
    await FeedPost.findByIdAndUpdate(postId, { $inc: { likeCount: -1 } });
  }

  return res.status(200).json({
    state: 'success',
    message: 'Successfully unliked!',
  });
});

const deleteReaction = catchAsync(async (req, res) => {
  const id = req.params.id;

  const reactionData = await PostReaction.findById(id);
  if (!reactionData) {
    return res.status(404).json({ message: 'Reaction not found' });
  }

  const postId = reactionData?.postId;
  const commentId = reactionData?.commentId;
  const replyId = reactionData?.replyId;

  await PostReaction.findByIdAndDelete(id);

  if (replyId) {
    await ReplyComment.findByIdAndUpdate(replyId, {
      $inc: { likeCount: -1 },
    });
  } else if (commentId) {
    await FeedPostComment.findByIdAndUpdate(commentId, {
      $inc: { likeCount: -1 },
    });
  } else {
    await FeedPost.findByIdAndUpdate(postId, {
      $inc: { likeCount: -1 },
    });
  }

  return res.status(200).json({
    state: 'success',
    message: 'Successfully unliked!',
  });
});

module.exports = {
  // getFeedPostByConnectedSmartsiteIds,
  // getConnectedFeedPostWithLikedStatusByUserid,
  createFeedPost,
  getFeedPost,
  getFeedPosts,
  getFeedPostBySmartsiteId,
  getUserFeedPost,
  fetchPostLikeStatus,
  deleteFeed,
  createFeedComment,
  getTransactionFeedBySmartsiteId,
  deleteFeedComment,
  updateFeedComment,
  getCommentsByPostId,
  createReaction,
  deleteReaction,
  deleteReactionV2,
  createCommentReply,
  updateCommentReply,
  deleteCommentReply,
  getConnectedFeedPostByUserid,
};
