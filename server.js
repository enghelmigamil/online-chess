const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static("public"));

const rooms = {};

function createRoomCode() {
  let code;
  do {
    code = Math.random().toString(36).substring(2, 8).toUpperCase();
  } while (rooms[code]);

  return code;
}

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("createRoom", () => {
    const roomCode = createRoomCode();

    rooms[roomCode] = {
      players: {
        white: socket.id,
        black: null
      },
      turn: "white",
      moves: []
    };

    socket.join(roomCode);

    socket.emit("roomCreated", {
      roomCode,
      color: "white"
    });

    console.log("Room created:", roomCode);
  });

  socket.on("joinRoom", (roomCode) => {
    roomCode = roomCode.toUpperCase().trim();

    const room = rooms[roomCode];

    if (!room) {
      socket.emit("errorMessage", "Room not found");
      return;
    }

    if (room.players.black) {
      socket.emit("errorMessage", "Room is full");
      return;
    }

    room.players.black = socket.id;
    socket.join(roomCode);

    socket.emit("roomJoined", {
      roomCode,
      color: "black"
    });

    io.to(roomCode).emit("gameStart", {
      roomCode,
      turn: room.turn
    });

    console.log("Player joined room:", roomCode);
  });

  socket.on("movePiece", (data) => {
    const { roomCode, move, color } = data;
    const room = rooms[roomCode];

    if (!room) {
      socket.emit("errorMessage", "Room does not exist");
      return;
    }

    if (color !== room.turn) {
      socket.emit("errorMessage", "Not your turn");
      return;
    }

    if (color === "white" && socket.id !== room.players.white) {
      socket.emit("errorMessage", "You are not white player");
      return;
    }

    if (color === "black" && socket.id !== room.players.black) {
      socket.emit("errorMessage", "You are not black player");
      return;
    }

    room.moves.push(move);
    room.turn = room.turn === "white" ? "black" : "white";

    io.to(roomCode).emit("pieceMoved", {
      move,
      nextTurn: room.turn
    });
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);

    for (const roomCode in rooms) {
      const room = rooms[roomCode];

      if (
        room.players.white === socket.id ||
        room.players.black === socket.id
      ) {
        io.to(roomCode).emit("opponentLeft");
        delete rooms[roomCode];
        console.log("Room deleted:", roomCode);
      }
    }
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});