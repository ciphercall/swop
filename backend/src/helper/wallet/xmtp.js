const { decryptMessage } = require('../../utils/string');
const createXmtpClient = require('../../utils/xmtpSetup');

const sendMessage = async (content, to, privateKey) => {
  // Data for the blockchain
  const ethPrivateKey = await decryptMessage(privateKey);

  // Send the message to the blockchain
  try {
    const client = await createXmtpClient(ethPrivateKey);
    const conversation = await client.conversations.newConversation(to);
    await conversation.send(content);
  } catch (error) {
    console.error('Error sending message to blockchain:', error);
  }
};

const getMessages = async (data) => {
  const { privateKey, conversationAddress, pageNumber, pageSize } = data;
  const ethPrivateKey = await decryptMessage(privateKey);
  const client = await createXmtpClient(ethPrivateKey);
  const conversation = await client.conversations.newConversation(
    conversationAddress
  );

  // Check for the specific conversation address
  if (conversationAddress === '0x1aCfC942A7b9D1eC9044800393D4Ad43E872adCA') {
    return [
      {
        _id: '12345',
        text: 'Welcome to SWOP!',
        image: null,
        createdAt: new Date(), // or a specific date if needed
        user: {
          _id: 'system',
          name: 'System',
          avatar: 'https://cgfrog.com/wp-content/uploads/2014/04/Character-Concept-art-3d-black-boy.png',
        },
      }
    ];
  }

  const start = (pageNumber - 1) * pageSize;
  const opts = {
    limit: pageSize,
    offset: start,
  };
  const messages = await conversation.messages(opts);

  const formattedMessages = messages.map((message) => {
    const content = JSON.parse(message.content);

    console.log("This is content: " + JSON.stringify(content.text));

    return {
      _id: message.id,
      text: content.text,
      image: content.image || null,
      createdAt: new Date(message.sent),
      user: {
        _id: message.senderAddress,
        name: 'SWOP User',
        avatar:
          'https://cgfrog.com/wp-content/uploads/2014/04/Character-Concept-art-3d-black-boy.png',
      },
    };
  });
  return formattedMessages;
};

const userSockets = {}; // Mapping of wallet address to socket ID

module.exports = {
  sendMessage,
  getMessages,
  userSockets,
};
