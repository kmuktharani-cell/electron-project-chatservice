const express = require('express');
const { getMessages, sendMessage, getChatUsers } = require('../controllers/chatController');
const authenticate = require('../middleware/auth.middleware');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get messages between current user and another user
router.get('/messages/:userId', getMessages);

// Send a message
router.post('/send', sendMessage);

// Get all users for chat
router.get('/users', getChatUsers);

module.exports = router;