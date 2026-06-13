const socket = io();

const boardElement = document.getElementById("board");
const info = document.getElementById("info");

const gameStatus = document.getElementById("gameStatus");
const lastMoveElement = document.getElementById("lastMove");
const whiteCapturedElement = document.getElementById("whiteCaptured");
const blackCapturedElement = document.getElementById("blackCaptured");

let roomCode = null;
let playerColor = null;
let currentTurn = "white";
let selected = null;
let possibleMoves = [];

let whiteCaptured = [];
let blackCaptured = [];
let gameOver = false;

const pieces = {
  r: "♜",
  n: "♞",
  b: "♝",
  q: "♛",
  k: "♚",
  p: "♟",
  R: "♖",
  N: "♘",
  B: "♗",
  Q: "♕",
  K: "♔",
  P: "♙"
};

let board = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"]
];

function createRoom() {
  socket.emit("createRoom");
}

function joinRoom() {
  const code = document.getElementById("roomInput").value.trim();

  if (!code) {
    alert("Enter room code");
    return;
  }

  socket.emit("joinRoom", code);
}

socket.on("roomCreated", (data) => {
  roomCode = data.roomCode;
  playerColor = data.color;
  gameOver = false;

  info.innerText = `Room: ${roomCode} | You are White | Waiting for player`;
  gameStatus.innerText = "Status: Waiting for another player";
  drawBoard();
});

socket.on("roomJoined", (data) => {
  roomCode = data.roomCode;
  playerColor = data.color;
  gameOver = false;

  info.innerText = `Room: ${roomCode} | You are Black`;
  gameStatus.innerText = "Status: Joined room";
  drawBoard();
});

socket.on("gameStart", (data) => {
  currentTurn = data.turn;
  updateInfo();
  drawBoard();
});

socket.on("pieceMoved", (data) => {
  applyMove(data.move);

  if (!gameOver) {
    currentTurn = data.nextTurn;
  }

  selected = null;
  possibleMoves = [];
  updateInfo();
  drawBoard();
});

socket.on("errorMessage", (msg) => {
  alert(msg);
});

socket.on("opponentLeft", () => {
  alert("Opponent left the game");
  location.reload();
});

function updateInfo() {
  if (!roomCode) {
    info.innerText = "Create or join a room";
    gameStatus.innerText = "Status: Create or join a room";
    return;
  }

  info.innerText = `Room: ${roomCode} | You are ${playerColor} | Turn: ${currentTurn}`;

  if (gameOver) {
    return;
  }

  if (playerColor === currentTurn) {
    gameStatus.innerText = "Status: Your turn";
  } else {
    gameStatus.innerText = "Status: Opponent turn";
  }
}

function drawBoard() {
  boardElement.innerHTML = "";

  for (let displayRow = 0; displayRow < 8; displayRow++) {
    for (let displayCol = 0; displayCol < 8; displayCol++) {
      let row = displayRow;
      let col = displayCol;

      if (playerColor === "black") {
        row = 7 - displayRow;
        col = 7 - displayCol;
      }

      const square = document.createElement("div");
      square.className = "square";
      square.classList.add((row + col) % 2 === 0 ? "light" : "dark");
      square.innerText = pieces[board[row][col]] || "";

      if (selected && selected.row === row && selected.col === col) {
        square.classList.add("selected");
      }

      if (isPossibleMove(row, col)) {
        square.classList.add("possible");
      }

      square.onclick = () => clickSquare(row, col);
      boardElement.appendChild(square);
    }
  }
}

function clickSquare(row, col) {
  if (gameOver) {
    alert("Game is over");
    return;
  }

  if (!roomCode) {
    alert("Create or join room first");
    return;
  }

  if (playerColor !== currentTurn) {
    alert("Not your turn");
    return;
  }

  const piece = board[row][col];

  if (!selected) {
    if (!piece) return;

    if (!isPlayerPiece(piece)) {
      alert("This is not your piece");
      return;
    }

    selected = { row, col };
    possibleMoves = getPossibleMoves(piece, row, col);
    drawBoard();
    return;
  }

  const selectedPiece = board[selected.row][selected.col];

  if (row === selected.row && col === selected.col) {
    selected = null;
    possibleMoves = [];
    drawBoard();
    return;
  }

  if (piece && isSameColor(selectedPiece, piece)) {
    selected = { row, col };
    possibleMoves = getPossibleMoves(piece, row, col);
    drawBoard();
    return;
  }

  if (!isValidMove(selectedPiece, selected.row, selected.col, row, col)) {
    selected = null;
    possibleMoves = [];
    drawBoard();
    alert("Invalid move");
    return;
  }

  const move = {
    fromRow: selected.row,
    fromCol: selected.col,
    toRow: row,
    toCol: col
  };

  socket.emit("movePiece", {
    roomCode,
    move,
    color: playerColor
  });

  selected = null;
  possibleMoves = [];
}

function getPossibleMoves(piece, row, col) {
  const moves = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const target = board[r][c];

      if (target && isSameColor(piece, target)) {
        continue;
      }

      if (isValidMove(piece, row, col, r, c)) {
        moves.push({ row: r, col: c });
      }
    }
  }

  return moves;
}

function isPossibleMove(row, col) {
  return possibleMoves.some((move) => {
    return move.row === row && move.col === col;
  });
}

function applyMove(move) {
  const piece = board[move.fromRow][move.fromCol];
  const capturedPiece = board[move.toRow][move.toCol];

  if (!piece) {
    return;
  }

  if (capturedPiece) {
    if (capturedPiece === capturedPiece.toUpperCase()) {
      blackCaptured.push(capturedPiece);
    } else {
      whiteCaptured.push(capturedPiece);
    }

    updateCapturedPieces();
  }

  board[move.toRow][move.toCol] = piece;
  board[move.fromRow][move.fromCol] = "";

  lastMoveElement.innerText =
    `Last Move: ${pieces[piece]} from ${positionName(move.fromRow, move.fromCol)} to ${positionName(move.toRow, move.toCol)}`;

  if (capturedPiece === "K") {
    gameOver = true;
    gameStatus.innerText = "Status: Black wins!";
    alert("Black wins! ♚");
  }

  if (capturedPiece === "k") {
    gameOver = true;
    gameStatus.innerText = "Status: White wins!";
    alert("White wins! ♔");
  }
}

function updateCapturedPieces() {
  whiteCapturedElement.innerText = whiteCaptured.map((p) => pieces[p]).join(" ");
  blackCapturedElement.innerText = blackCaptured.map((p) => pieces[p]).join(" ");
}

function positionName(row, col) {
  const files = ["A", "B", "C", "D", "E", "F", "G", "H"];
  return files[col] + (8 - row);
}

function isPlayerPiece(piece) {
  if (playerColor === "white") {
    return piece === piece.toUpperCase();
  }

  return piece === piece.toLowerCase();
}

function isSameColor(a, b) {
  return (
    a === a.toUpperCase() && b === b.toUpperCase()
  ) || (
    a === a.toLowerCase() && b === b.toLowerCase()
  );
}

function isValidMove(piece, fromRow, fromCol, toRow, toCol) {
  const rowDiff = toRow - fromRow;
  const colDiff = toCol - fromCol;
  const absRow = Math.abs(rowDiff);
  const absCol = Math.abs(colDiff);
  const target = board[toRow][toCol];

  if (piece === "P") {
    if (colDiff === 0 && rowDiff === -1 && target === "") return true;

    if (
      fromRow === 6 &&
      colDiff === 0 &&
      rowDiff === -2 &&
      target === "" &&
      board[5][fromCol] === ""
    ) {
      return true;
    }

    if (
      absCol === 1 &&
      rowDiff === -1 &&
      target !== "" &&
      target === target.toLowerCase()
    ) {
      return true;
    }
  }

  if (piece === "p") {
    if (colDiff === 0 && rowDiff === 1 && target === "") return true;

    if (
      fromRow === 1 &&
      colDiff === 0 &&
      rowDiff === 2 &&
      target === "" &&
      board[2][fromCol] === ""
    ) {
      return true;
    }

    if (
      absCol === 1 &&
      rowDiff === 1 &&
      target !== "" &&
      target === target.toUpperCase()
    ) {
      return true;
    }
  }

  if (piece.toLowerCase() === "r") {
    if (fromRow === toRow || fromCol === toCol) {
      return isPathClear(fromRow, fromCol, toRow, toCol);
    }
  }

  if (piece.toLowerCase() === "b") {
    if (absRow === absCol) {
      return isPathClear(fromRow, fromCol, toRow, toCol);
    }
  }

  if (piece.toLowerCase() === "q") {
    if (
      fromRow === toRow ||
      fromCol === toCol ||
      absRow === absCol
    ) {
      return isPathClear(fromRow, fromCol, toRow, toCol);
    }
  }

  if (piece.toLowerCase() === "n") {
    if (
      (absRow === 2 && absCol === 1) ||
      (absRow === 1 && absCol === 2)
    ) {
      return true;
    }
  }

  if (piece.toLowerCase() === "k") {
    if (absRow <= 1 && absCol <= 1) {
      return true;
    }
  }

  return false;
}

function isPathClear(fromRow, fromCol, toRow, toCol) {
  const rowStep = Math.sign(toRow - fromRow);
  const colStep = Math.sign(toCol - fromCol);

  let row = fromRow + rowStep;
  let col = fromCol + colStep;

  while (row !== toRow || col !== toCol) {
    if (board[row][col] !== "") {
      return false;
    }

    row += rowStep;
    col += colStep;
  }

  return true;
}

function restartPage() {
  location.reload();
}

drawBoard();
updateCapturedPieces();
updateInfo();