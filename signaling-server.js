const http = require('http');
const socketIO = require('socket.io');

// Create an HTTP server
const server = http.createServer();

// Attach Socket.IO to the server
const io = socketIO(server, {
  cors: {
    origin: '*',
  },
});

// Socket events
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('offer', (offer) => {
    socket.broadcast.emit('offer', offer);
  });

  socket.on('answer', (answer) => {
    socket.broadcast.emit('answer', answer);
  });

  socket.on('ice-candidate', (candidate) => {
    socket.broadcast.emit('ice-candidate', candidate);
  });

  // Forward video-state messages
  socket.on('video-state', (videoData) => {
    socket.broadcast.emit('video-state', videoData);
  });
});

// Listen on port 3000 and the specific IP
server.listen(3000, '192.168.1.160', () => {
  console.log('Server running on IP: 192.168.1.160 and port 3000');
});
