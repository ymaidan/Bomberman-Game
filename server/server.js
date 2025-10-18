const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');

// Import our modular components
const MESSAGE_TYPES = require('./MessageTypes');
const RoomManager = require('./RoomManager');
const GameLogic = require('./GameLogic');
const SocketHandlers = require('./SocketHandlers');

// Express setup
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Serve static files from client/public directory
app.use(express.static('client/public'));
// Also serve client files for module imports
app.use('/client', express.static('client'));

// Catch-all route - serve index.html for any route (for client-side routing)
app.get('*', (req, res) => {
    res.sendFile('index.html', { root: 'client/public' });
});

// Initialize managers and logic
const roomManager = new RoomManager();
const gameLogic = new GameLogic(io, roomManager);
const socketHandlers = new SocketHandlers(io, roomManager, gameLogic);

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Room management events
    socket.on(MESSAGE_TYPES.JOIN_ROOM, (data) => {
        socketHandlers.handleJoinRoom(socket, data);
    });

    socket.on(MESSAGE_TYPES.LEAVE_ROOM, () => {
        socketHandlers.handlePlayerLeave(socket);
    });

    // Game control events
    socket.on(MESSAGE_TYPES.PLAYER_READY, (data) => {
        socketHandlers.handlePlayerReady(socket, data);
    });

    // Gameplay events
    socket.on(MESSAGE_TYPES.PLAYER_MOVE, (data) => {
        socketHandlers.handlePlayerMove(socket, data);
    });

    socket.on(MESSAGE_TYPES.PLAYER_PUSH, (data) => {
        socketHandlers.handlePlayerPush(socket, data);
    });

    socket.on(MESSAGE_TYPES.BOMB_PLACED, (data) => {
        socketHandlers.handleBombPlaced(socket, data);
    });

    // Chat events
    socket.on(MESSAGE_TYPES.CHAT_MESSAGE, (data) => {
        socketHandlers.handleChatMessage(socket, data)
    })

    // Disconnect event
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        socketHandlers.handlePlayerLeave(socket);
    });
});

// Periodic cleanup
setInterval(() => {
    roomManager.cleanUpEmptyRooms();
}, 30000);

// Start server
const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log('🎮 Bomberman server initialized!');
});
