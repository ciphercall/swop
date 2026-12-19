// const { default: mongoose } = require('mongoose');
const Campaign = require('../../models/Campaign');
const FeedPost = require('../../models/feed/Post');
const Points = require('../../models/Points');

// const CreateOrUpdatePoints = async (req, res) => {
//   try {
//     const { userId, pointType, actionKey } = req.body;
//     if (
//       pointType === 'Receiving a Like on Your Feed' &&
//       !req?.body?.feedPostId
//     ) {
//       return res
//         .status(400)
//         .json({ success: false, message: 'Feed post id required' });
//     }

//     // Step 1: Find the campaign by actionKey
//     const campaign = await Campaign.findOne({ actionKey });

//     if (!campaign) {
//       return res
//         .status(404)
//         .json({ success: false, message: 'Campaign not found' });
//     }

//     // Check if the campaign is active and the start and end dates are valid
//     const currentDate = new Date();
//     if (
//       !campaign.isActive ||
//       (campaign.startDate && new Date(campaign.startDate) > currentDate) ||
//       (campaign.endDate && new Date(campaign.endDate) < currentDate)
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: 'Campaign is not active or not within the valid date range',
//       });
//     }

//     // Step 2: Find the corresponding pointType in the campaign's pointsList
//     const pointEntry = campaign.pointsList.find((p) => p.title === pointType);

//     if (!pointEntry) {
//       return res.status(400).json({
//         success: false,
//         message: 'Invalid point type for this campaign',
//       });
//     }

//     // Step 3: Retrieve the point value from the campaign
//     const pointValue = pointEntry.pointValue;

//     // Step 4: Find or create a user's points record
//     let userPoints = await Points.findOne({ userId });

//     if (!userPoints) {
//       // If no record exists, create a new one
//       userPoints = new Points({
//         userId,
//         availablePoints: pointValue,
//         totalEarnedPoints: pointValue,
//         activity: [
//           {
//             campaiginId: campaign._id,
//             pointType,
//             pointValue,
//           },
//         ],
//       });
//     } else {
//       // If record exists, update it
//       userPoints.availablePoints += pointValue;
//       userPoints.totalEarnedPoints += pointValue;
//       userPoints.activity.push({
//         campaiginId: campaign._id,
//         pointType,
//         pointValue,
//       });
//     }

//     // Step 5: Save updated points document
//     await userPoints.save();

//     res.status(200).json({
//       success: true,
//       message: 'Points added successfully',
//       points: userPoints,
//     });
//   } catch (error) {
//     res.status(500).json({ success: false, error: error.message });
//   }
// };
const CreateOrUpdatePoints = async (req, res) => {
  try {
    const { pointType, actionKey, feedPostId } = req.body;
    // let userId = req.body.userId;
    console.log('req.body 1', req.body);
    // console.log('user Id', userId);

    // Validate feedPostId for 'Receiving a Like on Your Feed' pointType
    if (pointType === 'Receiving a Like on Your Feed' && !feedPostId) {
      return res
        .status(400)
        .json({ success: false, message: 'Feed post id required' });
    }

    if (pointType === 'Receiving a Like on Your Feed' && feedPostId) {
      const feedData = await FeedPost.findById(feedPostId);
      const id = feedData.userId;
      req.body.userId = id;
    }

    console.log('req.body 2', req.body);

    // Step 1: Find the campaign by actionKey
    const campaign = await Campaign.findOne({ actionKey });

    if (!campaign) {
      return res
        .status(404)
        .json({ success: false, message: 'Campaign not found' });
    }

    // Check if the campaign is active and the start and end dates are valid
    const currentDate = new Date();
    if (
      !campaign.isActive ||
      (campaign.startDate && new Date(campaign.startDate) > currentDate) ||
      (campaign.endDate && new Date(campaign.endDate) < currentDate)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Campaign is not active or not within the valid date range',
      });
    }

    // Step 2: Find the corresponding pointType in the campaign's pointsList
    const pointEntry = campaign.pointsList.find((p) => p.title === pointType);

    if (!pointEntry) {
      return res.status(400).json({
        success: false,
        message: 'Invalid point type for this campaign',
      });
    }

    // Step 3: Retrieve the point value from the campaign
    const pointValue = pointEntry.pointValue;

    // Step 4: Find or create a user's points record
    let userPoints = await Points.findOne({ userId: req.body.userId });

    if (!userPoints) {
      // If no record exists, create a new one
      userPoints = new Points({
        userId: req.body.userId,
        availablePoints: pointValue,
        totalEarnedPoints: pointValue,
        activity: [
          {
            campaiginId: campaign._id,
            userId: req.body.userId,
            pointType,
            pointValue,
            feedPostId:
              pointType === 'Receiving a Like on Your Feed'
                ? feedPostId
                : undefined,
          },
        ],
      });
    } else {
      // Check if an activity entry with the same pointType and feedPostId already exists
      if (pointType === 'Receiving a Like on Your Feed') {
        const existingActivity = userPoints.activity.find(
          (activity) =>
            activity.pointType === pointType &&
            activity.feedPostId === feedPostId
        );

        if (existingActivity) {
          return res.status(400).json({
            success: false,
            message: 'Points already added for this feed post',
          });
        }
      }

      // If record exists, update it
      userPoints.availablePoints += pointValue;
      userPoints.totalEarnedPoints += pointValue;
      userPoints.activity.push({
        campaiginId: campaign._id,
        pointType,
        pointValue,
        feedPostId:
          pointType === 'Receiving a Like on Your Feed'
            ? feedPostId
            : undefined,
      });
    }

    // Step 5: Save updated points document
    await userPoints.save();

    res.status(200).json({
      success: true,
      message: 'Points added successfully',
      points: userPoints,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
const UserPointData = async (req, res) => {
  try {
    const { userId } = req.params;
    const userPoints = await Points.findOne({ userId }).populate(
      'activity.campaiginId'
    );

    if (!userPoints) {
      return res
        .status(404)
        .json({ success: false, message: 'User points data not found' });
    }

    res.status(200).json({ success: true, points: userPoints });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

const UserTotalPoints = async (req, res) => {
  try {
    const { userId } = req.params;
    const userPoints = await Points.findOne({ userId });

    if (!userPoints) {
      return res
        .status(404)
        .json({ success: false, message: 'User points data not found' });
    }

    res
      .status(200)
      .json({ success: true, availablePoints: userPoints.availablePoints });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

const CreateCampaign = async (req, res) => {
  try {
    const {
      title,
      actionKey,
      isActive,
      startDate,
      endDate,
      maxAllocatePoints,
      totalClaimPoints,
      pointsList,
    } = req.body;

    // Create new campaign instance
    const newCampaign = new Campaign({
      title,
      actionKey,
      isActive,
      startDate,
      endDate,
      maxAllocatePoints,
      totalClaimPoints,
      pointsList,
    });

    // Save to database
    await newCampaign.save();
    return res.status(200).json({
      state: 'success',
      message: 'New campaign created!',
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};
const GetAllCampaigns = async (req, res) => {
  try {
    const campaigns = await Campaign.find(); // Retrieve all campaigns
    res.status(200).json({ success: true, data: campaigns });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
const UpdateCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const updatedData = req.body;

    const campaign = await Campaign.findByIdAndUpdate(id, updatedData, {
      new: true,
    });

    if (!campaign) {
      return res
        .status(404)
        .json({ success: false, message: 'Campaign not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Campaign updated successfully',
      campaign,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

const UpdateCampaignPointList = async (req, res) => {
  try {
    const { campaignId, pointListId, updatedPointData } = req.body;

    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      return res
        .status(404)
        .json({ success: false, message: 'Campaign not found' });
    }

    const pointIndex = campaign.pointsList.findIndex(
      (p) => p._id.toString() === pointListId
    );
    if (pointIndex === -1) {
      return res
        .status(404)
        .json({ success: false, message: 'Point list entry not found' });
    }

    Object.assign(campaign.pointsList[pointIndex], updatedPointData);
    await campaign.save();

    res.status(200).json({
      success: true,
      message: 'Point list updated successfully',
      campaign,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
  CreateOrUpdatePoints,
  CreateCampaign,
  GetAllCampaigns,
  UserPointData,
  UserTotalPoints,
  UpdateCampaign,
  UpdateCampaignPointList,
};
