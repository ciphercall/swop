const axios = require('axios');
const createXmtpClient = require('./xmtpSetup');
const messageStatusUtils = require('./MessageStatusUtils');

// eslint-disable-next-line no-restricted-syntax
const getPeerList = async function getPeers(conversationList) {
  const result = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const conversation of conversationList) {
    result.push(conversation.peerAddress);
  }
  return result;
};

async function getBatchesEnsName(privateKey) {
  // const cacheEnsName = await getDataFromRedis(`batchesEnsName-${privateKey}`);
  // const parseData = JSON.parse(cacheEnsName);
  // if (parseData) {
  //   return parseData;
  // }

  const client = await createXmtpClient(privateKey);
  const conversationList = await client.conversations.list();
  const peerAddresses = await conversationList.reduce((acc, conversation) => {
    if (!acc.includes(conversation.peerAddress)) {
      acc.push(conversation.peerAddress);
    }
    return acc;
  }, []);

  const apiUrl = 'https://ens-gateway.swop.workers.dev/batchNames';
  const body = {
    owners: peerAddresses,
  };

  const response = await axios.post(apiUrl, body, {
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // set data in redis for 5 mintues
  // await setDataInRedisWithDuration(
  //   `batchesEnsName-${privateKey}`,
  //   60 * 5,
  //   JSON.stringify(response.data)
  // );

  return response.data;
}

//-----------------This is the hybrid code---------------------------------------------

async function getConversationList(privateKey, senderWalletAddress) {
  try {
    const client = await createXmtpClient(privateKey);
    const conversationList = await client.conversations.list();

    const conversationsData = await Promise.all(
      conversationList.map(async (conversation) => {
        try {
          const messages = await conversation.messages();
          let lastMessageTime = 0;
          const messageIDs = [];

          messages.forEach((message) => {
            try {
              if (!message.content) return;
              const parsedText = JSON.parse(message.content);
              if (parsedText.id) {
                messageIDs.push(parsedText.id);
              }
              if (message.sent) {
                const messageTime = new Date(message.sent).getTime();
                if (messageTime > lastMessageTime) {
                  lastMessageTime = messageTime;
                }
              }
            } catch (error) {
              // Ignore parsing errors or missing ids and continue to the next message
            }
          });

          const unreadCount = await Promise.all(
            messageIDs.map(async (messageId) => {
              if (messageId) {
                const messageData = await messageStatusUtils.getMessageStatus(
                  messageId
                );
                if (!messageData || typeof messageData !== 'object') {
                  return 0; // Default to 0 if messageData is not valid
                }
                return messageData.status !== 'read' &&
                  messageData.senderWalletAddress !== senderWalletAddress
                  ? 1
                  : 0;
              }
              return 0;
            })
          ).then((counts) => counts.reduce((acc, count) => acc + count, 0));

          return {
            peerAddress: conversation.peerAddress,
            lastMessageTime,
            unreadCount,
          };
        } catch (error) {
          console.error('Error processing conversation:', error);
          return null;
        }
      })
    );

    // const validConversations = conversationsData.filter((convo) => convo);
    // validConversations.sort((a, b) => b.lastMessageTime - a.lastMessageTime);

    const validConversations = conversationsData
      .filter(
        (convo) =>
          convo &&
          convo.peerAddress !== '0x16ebc062A049631074257a1d0c62E1Ed5BCFB1b3'
      )
      .sort((a, b) => b.lastMessageTime - a.lastMessageTime);

    return validConversations;
  } catch (error) {
    console.error('Error in fetching conversations:', error);
    throw error;
  }
}

module.exports = { getPeerList, getBatchesEnsName, getConversationList };
