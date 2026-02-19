const Message = require('../models/Message');
const User = require('../models/user');

// Get messages between two users
const getMessages = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.user.id;

        const messages = await Message.find({
            $or: [
                { sender: currentUserId, receiver: userId },
                { sender: userId, receiver: currentUserId }
            ]
        }).sort({ timestamp: 1 }).populate('sender', 'firstName lastName').populate('receiver', 'firstName lastName');

        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching messages', error: error.message });
    }
};

// Send a message (this will be handled via Socket.IO, but also provide REST endpoint)
const sendMessage = async (req, res) => {
    try {
        const { receiver, content } = req.body;
        const sender = req.user.id;

        const message = new Message({
            sender,
            receiver,
            content
        });

        await message.save();

        // Populate sender and receiver for response
        await message.populate('sender', 'firstName lastName');
        await message.populate('receiver', 'firstName lastName');

        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: 'Error sending message', error: error.message });
    }
};

// Get all users for chat (except self)
const getChatUsers = async (req, res) => {
    try {
        const currentUserId = req.user.id;

        const users = await User.find({ _id: { $ne: currentUserId } }, 'firstName lastName email team department');

        res.status(200).json(users);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching users', error: error.message });
    }
};

module.exports = {
    getMessages,
    sendMessage,
    getChatUsers
};