
import { Server } from "socket.io";
import { corsOriginValidator } from "../config/cors.js";

let connections = {};
let messages = {};
let timeOnline = {};

const socketRooms = {};
const MAX_ROOM_MESSAGES = 200;

const connectToSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: corsOriginValidator,
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-call", (path) => {
      if (!path || typeof path !== "string") return;

      // Prevent duplicate room joining
      if (socketRooms[socket.id] === path) return;

      // Leave previous room if necessary
      const previousRoom = socketRooms[socket.id];

      if (previousRoom) {
        leaveRoom(socket, previousRoom);
      }

      if (!connections[path]) {
        connections[path] = [];
      }

      // Notify existing participants about the new user
      const existingUsers = [...connections[path]];

      connections[path].push(socket.id);
      socketRooms[socket.id] = path;
      timeOnline[socket.id] = new Date();

      socket.join(path);

      // Send existing participants to the new user
      socket.emit("existing-users", existingUsers);

      // Notify existing users about the new participant
      existingUsers.forEach((userId) => {
        io.to(userId).emit("user-joined", socket.id);
      });

      // Restore previous chat messages
      if (messages[path]) {
        messages[path].forEach((message) => {
          socket.emit(
            "chat-message",
            message.data,
            message.sender,
            message["socket-id-sender"]
          );
        });
      }

      console.log(
        `User ${socket.id} joined room ${path}. Participants:`,
        connections[path]
      );
    });

    // WebRTC signaling
    socket.on("signal", (toId, message) => {
      if (typeof toId !== "string" || !toId || !message) return;

      io.to(toId).emit("signal", socket.id, message);
    });

    // Chat messages
    socket.on("chat-message", (data, sender) => {
      const room = socketRooms[socket.id];

      if (!room || !connections[room]) return;
      if (typeof data !== "string" || !data.trim()) return;

      const safeSender = typeof sender === "string" && sender.trim() ? sender.trim() : "Participant";

      if (!messages[room]) {
        messages[room] = [];
      }

      const message = {
        sender: safeSender,
        data,
        "socket-id-sender": socket.id
      };

      messages[room].push(message);
      if (messages[room].length > MAX_ROOM_MESSAGES) {
        messages[room].shift();
      }

      connections[room].forEach((userId) => {
        io.to(userId).emit(
          "chat-message",
          data,
          safeSender,
          socket.id
        );
      });
    });

    function leaveRoom(currentSocket, room) {
      if (!connections[room]) return;

      connections[room] = connections[room].filter(
        (id) => id !== currentSocket.id
      );

      currentSocket.to(room).emit("user-left", currentSocket.id);

      currentSocket.leave(room);

      if (connections[room].length === 0) {
        delete connections[room];
        delete messages[room];
      }

      delete socketRooms[currentSocket.id];
      delete timeOnline[currentSocket.id];
    }

    socket.on("leave-call", () => {
      const room = socketRooms[socket.id];

      if (room) {
        leaveRoom(socket, room);
      }
    });

    socket.on("disconnect", () => {
      const room = socketRooms[socket.id];

      if (room) {
        leaveRoom(socket, room);
      }

      console.log("User disconnected:", socket.id);
    });
  });

  return io;
};

export default connectToSocket;
