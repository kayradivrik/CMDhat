const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*', // We'll allow all origins for now, adjust in production
    methods: ['GET', 'POST'],
  },
});

let users = {};

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('set_username', (username) => {
    users[socket.id] = username;
    socket.broadcast.emit('system_message', { text: `🔔 ${username} odaya katıldı.` });
    io.emit('update_users', Object.values(users));
  });

  socket.on('send_message', (data) => {
    io.emit('receive_message', data);
  });

  socket.on('typing', (isTyping) => {
    if (users[socket.id]) {
        socket.broadcast.emit('user_typing', { username: users[socket.id], isTyping });
    }
  });

  socket.on('disconnect', () => {
    if (users[socket.id]) {
      const username = users[socket.id];
      delete users[socket.id];
      socket.broadcast.emit('system_message', { text: `🚪 ${username} odadan ayrıldı.` });
      io.emit('update_users', Object.values(users));
    }
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Socket.io server is running on port ${PORT}`);
});
