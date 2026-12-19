const socketIO = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const app = require('./app');
const chatServer = require('./helper/wallet/xmtp');
const messageStatusUtils = require('./utils/MessageStatusUtils');
const { PORT } = require('./config');

// This codebase has many fire-and-forget promises (wallet RPC, XMTP, optional
// integrations). Node 18 exits on an unhandled rejection by default, which would
// take the whole API down for one failed background call; log it instead.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection (non-fatal):', reason);
});

function createMessageObject(content, image = null) {
  const messageContent = {
    text: content,
    id: uuidv4(),
  };

  if (image) {
    messageContent.image = image;
  }

  return messageContent;
}

const port = PORT;

const server = app.listen(port, () => {
  console.log(`Running on port ${port}`);
});

// Create io instance 2
const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
});

io.on('connection', (socket) => {
  console.log(`A user connected: ${socket.id}`);

  socket.on('register', (userWalletAddress) => {
    // eslint-disable-next-line no-prototype-builtins
    if (chatServer.userSockets.hasOwnProperty(userWalletAddress)) {
      console.log(`User reconnected: ${userWalletAddress}`);
    } else {
      console.log(`User registered: ${userWalletAddress}`);
    }
    chatServer.userSockets[userWalletAddress] = socket.id;
  });

  //------------------------------- updating chat list -----------------------
  socket.on('new message notice', (wallet_addr2) => {
    const targeted_usr_socketId = chatServer.userSockets[wallet_addr2];
    io.to(targeted_usr_socketId).emit('you_have_new_message');
    console.log(`New message notification for wallet: ${wallet_addr2}`);
  });

  socket.on(
    'send private message',
    async ({ content, to, privateKey, image }) => {
      const recipientSocketId = chatServer.userSockets[to];
      const senderSocketId = socket.id;

      const messageObject = createMessageObject(content, image);
      console.log(`Recipient socket ID: ${recipientSocketId}`);
      console.log(`Sender socket ID: ${senderSocketId}`);

      const senderWalletAddress = Object.keys(chatServer.userSockets).find(
        (address) => chatServer.userSockets[address] === senderSocketId
      );

      let status;
      const formattedMessage = {
        text: messageObject.text,
        image: messageObject.image || null, // Add the image key if present
        createdAt: new Date(),
        user: {
          _id: senderWalletAddress,
          name: null,
          avatar:
            'https://cgfrog.com/wp-content/uploads/2014/04/Character-Concept-art-3d-black-boy.png',
        },
      };

      try {
        if (recipientSocketId) {
          await chatServer.sendMessage(
            JSON.stringify(messageObject),
            to,
            privateKey
          );
          io.to(recipientSocketId).emit(
            'receive private message',
            formattedMessage
          );
          io.to(senderSocketId).emit(
            'receive private message personal',
            formattedMessage
          );
          status = await messageStatusUtils.createMessageStatus(
            messageObject.id,
            senderWalletAddress,
            'delivered'
          );
        } else {
          await chatServer.sendMessage(
            JSON.stringify(messageObject),
            to,
            privateKey
          );
          io.to(senderSocketId).emit(
            'receive private message personal',
            formattedMessage
          );
          status = await messageStatusUtils.createMessageStatus(
            messageObject.id,
            senderWalletAddress,
            'sent'
          );
        }
      } catch (error) {
        console.log('Error sending message:', error);
      }
      io.to(senderSocketId).emit('updated status', status);
    }
  );

  socket.on('requestOldMessages', async (data) => {
    data.pageNumber = 1;
    data.pageSize = 50;

    try {
      console.log('this is the data: ' + JSON.stringify(data));
      const oldMessages = await chatServer.getMessages(data);

      // const messageIds = oldMessages
      //   .map((message) => {
      //     try {
      //       const parsedMessage = JSON.parse(message.text);
      //       console.log(`Parsed message ID: ${parsedMessage.id}`); // Add logging
      //       return parsedMessage.id;
      //     } catch (error) {
      //       console.error(`Error parsing message: ${message.text}`, error);
      //       return null;
      //     }
      //   })
      //   .filter((id) => id !== null);

      const recepientWalletAddress = data.conversationAddress;
      const unreadMessageIds = await messageStatusUtils.getUnreadMessageIds(
        recepientWalletAddress
      );
      console.log(`Unread message IDs: ${unreadMessageIds}`); // Add logging

      for (const messageId of unreadMessageIds) {
        if (messageId) {
          try {
            console.log(`Updating message ID to read: ${messageId}`); // Add logging
            await messageStatusUtils.updateMessageStatusByMessageId(
              messageId,
              'read'
            );
          } catch (error) {
            console.error(
              `Error updating status for message ID ${messageId}:`,
              error
            );
          }
        }
      }
      socket.emit('oldMessages', oldMessages);
      console.log('Old messages sent from the server!');

      data.pageNumber++;
    } catch (error) {
      console.error('Error fetching old messages:', error);
    }
  });

  socket.on('get message status', async (data) => {
    try {
      const messageData = await messageStatusUtils.getMessageStatus(
        data.messageId
      );

      if (messageData) {
        // Get sender's socket ID using their wallet address
        const senderSocketId =
          chatServer.userSockets[messageData.senderWalletAddress];

        // Check if sender's socket exists
        if (senderSocketId) {
          io.to(senderSocketId).emit('messageStatusUpdated', {
            status: messageData.status,
            messageId: data.messageId,
            senderWalletAddress: messageData.senderWalletAddress,
          });
        } else {
          // console.log("Sender is offline. Message Status update failed");
        }
      } else {
        // Handle the case where the message status is not found
      }
      const msgDlt = await messageStatusUtils.deleteMsgSts();
      console.log(msgDlt);
    } catch (error) {
      console.error('Error fetching message status:', error);
    }
  });

  socket.on('message read', async (data) => {
    try {
      // Ensure both messageId and senderWalletAddress are present
      if (!data.messageId) {
        console.error('Missing messageId');
        return;
      }

      const updatedStatus =
        await messageStatusUtils.updateMessageStatusByMessageId(
          data.messageId,
          'read'
        );

      // Check if the update was successful
      if (updatedStatus) {
        console.log(`this is updated document after update: ${updatedStatus}`);
      } else {
        console.warn('Message status not updated.');
      }
    } catch (error) {
      console.error('Error updating message status:', error);
    }
  });

  socket.on('disconnect', () => {
    const disconnectedUser = Object.entries(chatServer.userSockets).find(
      ([userWalletAddress, socketId]) => socketId === socket.id
    );

    if (disconnectedUser) {
      // const [userWalletAddress] = disconnectedUser;
      // delete chatServer.userSockets[userWalletAddress];
      console.log(`User disconnected: ${socket.id}`);
    }
  });
});

// const doClustering = false;

// if (cluster.isMaster && doClustering) {
//   for (let i = 0; i < numCPUs; i += 1) {
//     cluster.fork();
//   }
// } else {
//   const server = app.listen(port, () => {
//     console.log(`Running on port ${port}`);
//   });

//   // Create io instance
//   const io = socketIO(server, {
//     cors: {
//       origin: '*',
//       methods: ['GET', 'POST'],
//     },
//     transports: ['websocket', 'polling'],
//   });

//   io.on('connection', (socket) => {
//     console.log('user connected', socket.id);
//     socket.on('disconnect', () => {
//       console.log('user disconnected');
//     });
//   });
// }
