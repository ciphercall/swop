const express = require('express');

const router = express.Router();
const createXmtpClient = require('../../utils/xmtpSetup');
const messageStatusUtils = require('../../utils/MessageStatusUtils');
const stringOp = require('../../utils/string');

router.post('/sendMessage', async (req, res) => {
  const { privateKey, recipientAddress, message } = req.body;
  try {
    const client = await createXmtpClient(privateKey);
    const conversation = await client.conversations.newConversation(
      recipientAddress
    );
    await conversation.send(message);
    res.status(200).send('Message sent successfully');
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get('/getMessages', async (req, res) => {
  const { privateKey, conversationAddress, pageNumber, pageSize } = req.query;
  try {
    const decryptedPrivateKey = await stringOp.decryptMessage(privateKey);
    const client = await createXmtpClient(decryptedPrivateKey);
    const conversation = await client.conversations.newConversation(
      conversationAddress
    );

    // Calculate the starting index
    const start = (pageNumber - 1) * pageSize;

    const opts = {
      limit: pageSize,
      offset: start,
    };
    const messages = await conversation.messages(opts);

    console.log(messages); // Log to inspect the structure

    const formattedMessages = messages.map((message) => ({
      _id: message.id, // Using message's unique identifier
      text: message.content,
      createdAt: new Date(message.sent), // Assuming message.sent is a timestamp
      user: {
        _id: message.senderAddress, // User's wallet address as the user ID
        name: 'SWOP User', // Logic to get user's name based on senderAddress (if available)
        avatar:
          'https://cgfrog.com/wp-content/uploads/2014/04/Character-Concept-art-3d-black-boy.png', // Logic to get user's avatar URL based on senderAddress (if available)
      },
    }));

    res.status(200).json(formattedMessages);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.post('/getConversationList', async (req, res) => {
  const { privateKey, senderWalletAddress } = req.body;
  try {
    const client = await createXmtpClient(privateKey);
    const conversationList = await client.conversations.list();

    // 1. Sort and extract data
    const conversationsData = [];
    let conversationData = {};

    await Promise.all(
      conversationList.map(async (conversation) => {
        const messages = await conversation.messages();
        const messageIDs = messages.map((message) => {
          try {
            const parsedText = JSON.parse(message.content);
            return parsedText.id;
          } catch (error) {
            console.error(
              `Error parsing message text for ID: ${message.text}`,
              error
            );
            return null;
          }
        });
        const lastMessage =
          messages.length > 0 ? messages[messages.length - 1] : null;

        // Extract message time (handle missing 'sent')
        const lastMessageTime =
          lastMessage && lastMessage.sent ? Date.parse(lastMessage.sent) : null; // Or provide a default date if needed

        conversationData = {
          peerAddress: conversation.peerAddress,
          lastMessageTime,
        };

        conversationsData.push(conversationData);
      })
    );

    conversationsData.sort((a, b) => b.lastMessageTime - a.lastMessageTime);

    const peerMessageCounts = [];
    for (const conversation of conversationList) {
      const { peerAddress } = conversationData;
      let unreadCount = 0;

      // eslint-disable-next-line no-await-in-loop
      const messages = await conversation.messages();
      const messageIDs = messages.map((message) => {
        try {
          const parsedText = JSON.parse(message.content);
          return parsedText.id;
        } catch (error) {
          console.error(
            `Error parsing message text for ID: ${message.text}`,
            error
          );
          return null;
        }
      });
      // Assuming messages for a conversation are already available from previous steps
      for (const messageId of messageIDs) {
        if (messageId) {
          // Check if ID retrieval was successful
          // eslint-disable-next-line no-await-in-loop
          let messageData = await messageStatusUtils.getMessageStatus(
            messageId
          );
          // Ensure JSON format
          if (!messageData || typeof messageData !== 'object') {
            messageData = { status: 'read', senderWalletAddress: 'unknown' }; // Default values
          }

          // Extract sender's wallet address (adjust if needed)
          const messageSenderWalletAddress = messageData.senderWalletAddress;

          // Filtering logic
          if (
            messageData.status !== 'read' &&
            messageSenderWalletAddress !== senderWalletAddress
          ) {
            unreadCount++;
          }
        }
      }

      if (unreadCount > 0) {
        peerMessageCounts.push({ peerAddress, unreadCount });
      }
    }

    const sortedPeerWithMsgCount = {
      countList: peerMessageCounts,
      sortedPeer: conversationsData,
    }; // 2. Respond with sorted data
    console.log(`this is sorted list: ${JSON.stringify(conversationsData)}`);
    console.log(
      `this is message count list: ${JSON.stringify(peerMessageCounts)}`
    );
    res.status(200).send(JSON.stringify(sortedPeerWithMsgCount));
  } catch (error) {
    res.status(500).send(error.message);
  }
});

// router.post('/getConversationList', async (req, res) => {
//   const { privateKey } = req.body;
//   try {
//     const client = await createXmtpClient(privateKey);
//     const conversationList = await client.conversations.list();

//     const result = await getPeerList(conversationList);
//     console.log(`this is result: ${JSON.stringify(result)}`);
//     res.status(200).send(JSON.stringify(result));
//   } catch (error) {
//     console.log('🚀 ~ router.post ~ error:', error);
//     return res.status(200).send([]);
//   }
// });

module.exports = router;
