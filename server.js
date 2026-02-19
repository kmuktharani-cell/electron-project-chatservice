// server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const http = require("http");
const socketIo = require("socket.io");
const { verifyToken } = require("./utils/jwt");

const managerRoutes = require("./routes/manager.routes");
const loginRoutes = require("./routes/login.routes");
const employeeRoutes = require("./routes/employeeRoutes");
const trackerRoutes = require("./routes/tracker.routes");
const chatRoutes = require("./routes/chatRoutes");
const Tracker = require("./models/Tracker");


const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*", // Adjust for production
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/managers", managerRoutes);
app.use("/api/auth", loginRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/tracker", trackerRoutes);
app.use("/api/chat", chatRoutes);

// Socket.IO setup
const userSockets = new Map(); // userId -> socketId

io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
        return next(new Error('Authentication error'));
    }
    try {
        const decoded = verifyToken(token);
        socket.userId = decoded.id;
        next();
    } catch (err) {
        next(new Error('Authentication error'));
    }
});

io.on('connection', (socket) => {
    console.log('User connected:', socket.userId);
    userSockets.set(socket.userId, socket.id);

    socket.on('sendMessage', async (data) => {
        try {
            const { receiver, content } = data;
            const sender = socket.userId;

            const Message = require('./models/Message');
            const message = new Message({
                sender,
                receiver,
                content
            });
            await message.save();

            // Populate for emission
            await message.populate('sender', 'firstName lastName');
            await message.populate('receiver', 'firstName lastName');

            // Emit to receiver if online
            const receiverSocketId = userSockets.get(receiver);
            if (receiverSocketId) {
                io.to(receiverSocketId).emit('newMessage', message);
            }

            // Emit back to sender
            socket.emit('messageSent', message);
        } catch (error) {
            socket.emit('error', { message: 'Error sending message' });
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.userId);
        userSockets.delete(socket.userId);
    });
});


// Test route to confirm server is running
app.get("/", (req, res) => {
    res.send("Backend is running!");
});

// Start server function
let PORT = parseInt(process.env.PORT) || 5001;

// Handle port already in use
server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`⚠️ Port ${PORT} is in use, trying ${PORT + 1}...`);
        PORT = PORT + 1;
        server.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });
    }
});

mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log("✅ MongoDB Atlas Connected");
        server.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });

        //Heartbeat monitoring - set employees to offline if no heartbeat in last 2 minutes
        setInterval(async () => {
            try {
                const threshold = new Date(Date.now() - 2 * 60 * 1000); // 2 minutes

                await Tracker.updateMany(
                    { lastHeartbeat: { $lt: threshold } },
                    { status: "offline" }
                );
            } catch (error) {
                console.error("Heartbeat monitoring error:", error);
            }
        }, 30000);
    })
    .catch((err) => {
        console.error("❌ MongoDB connection failed:", err);
        // Don't exit, try to start server anyway for testing
        console.log("Starting server without MongoDB...");
        server.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT} (without DB)`);
        });
    });
