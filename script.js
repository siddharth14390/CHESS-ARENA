
import { Chess } from "https://esm.sh/chess.js@1.4.0";

// CHESS GAME
let game = new Chess();
let humanColor = "w";
let selected = null;
let legalTargets = [];
let flipped = false;
let lastMove = null;
let thinking = false;
let games = 0;
let engine = null;
let engineReady = false;
let engineFailed = false;

const board = document.getElementById("board");
const status = document.getElementById("gameStatus");
const slider = document.getElementById("difficulty");
const levelText = document.getElementById("levelText");
const colorChoice = document.getElementById("colorChoice");

const pieces = {
  wk: "♔", wq: "♕", wr: "♖",
  wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜",
  bb: "♝", bn: "♞", bp: "♟"
};

function updateDifficulty() {
  const level = Number(slider.value);
  const names = [
    "Beginner", "Beginner", "Beginner",
    "Easy", "Easy", "Easy",
    "Casual", "Casual", "Casual",
    "Intermediate", "Intermediate", "Intermediate",
    "Advanced", "Advanced", "Advanced",
    "Expert", "Expert", "Expert",
    "Master", "Master", "Maximum"
  ];

  levelText.textContent = `${names[level]} · Level ${level}`;
  document.getElementById("botElo").textContent =
    `LEVEL ${level}`;

  if (engine && engineReady) {
    configureEngine();
  }
}

slider.addEventListener("input", updateDifficulty);

function configureEngine() {
  if (!engine) return;

  const level = Number(slider.value);

  engine.postMessage(
    `setoption name Skill Level value ${level}`
  );

  engine.postMessage(
    "setoption name UCI_LimitStrength value true"
  );

  // Stockfish's minimum supported UCI Elo is 1320.
  engine.postMessage(
    "setoption name UCI_Elo value 1320"
  );
}

// LOAD STOCKFISH
function loadEngine() {
  try {
    engine = new Worker(
      "https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-16.0.0-lite-single.js"
    );

    engine.onmessage = function(event) {
      const message = String(event.data);

      if (message === "uciok") {
        engine.postMessage("isready");
      }

      if (message === "readyok") {
        engineReady = true;
        configureEngine();

        if (game.turn() !== humanColor && !game.isGameOver()) {
          setTimeout(botMove, 300);
        }
      }

      if (message.startsWith("bestmove")) {
        thinking = false;

        const move = message.split(" ")[1];

        if (move && move !== "(none)" && !game.isGameOver()) {
          try {
            game.move({
              from: move.substring(0, 2),
              to: move.substring(2, 4),
              promotion: move.length > 4 ? move[4] : "q"
            });

            lastMove = {
              from: move.substring(0, 2),
              to: move.substring(2, 4)
            };

            selected = null;
            renderBoard();
            updateStatus();
          } catch (error) {
            randomBotMove();
          }
        } else {
          updateStatus();
        }
      }
    };

    engine.onerror = function() {
      engineFailed = true;
      thinking = false;
      status.textContent =
        "Engine unavailable. Using basic computer opponent.";
      if (game.turn() !== humanColor) randomBotMove();
    };

    engine.postMessage("uci");

  } catch (error) {
    engineFailed = true;
    status.textContent = "Engine unavailable. Using basic computer opponent.";
  }
}

// DRAW BOARD
function renderBoard() {
  board.innerHTML = "";

  const files = flipped
    ? ["h", "g", "f", "e", "d", "c", "b", "a"]
    : ["a", "b", "c", "d", "e", "f", "g", "h"];

  const ranks = flipped
    ? [1, 2, 3, 4, 5, 6, 7, 8]
    : [8, 7, 6, 5, 4, 3, 2, 1];

  const targets = legalTargets.map(m => m.to);

  ranks.forEach((rank, row) => {
    files.forEach((file, col) => {
      const square = file + rank;
      const piece = game.get(square);

      const cell = document.createElement("div");
      const isLight = (row + col) % 2 === 0;

      cell.className = "square " +
        (isLight ? "light" : "dark");

      if (selected === square) {
        cell.classList.add("selected");
      }

      if (
        lastMove &&
        (lastMove.from === square || lastMove.to === square)
      ) {
        cell.classList.add("last");
      }

      if (targets.includes(square)) {
        cell.classList.add("legal");
      }

      if (piece) {
        const span = document.createElement("span");
        span.className = "piece " +
          (piece.color === "w" ? "white" : "black");

        span.textContent =
          pieces[piece.color + piece.type];

        cell.appendChild(span);
      }

      if (col === 0) {
        const coord = document.createElement("span");
        coord.className = "coord";
        coord.textContent = rank;
        cell.appendChild(coord);
      }

      if (row === 7) {
        const coord = document.createElement("span");
        coord.className = "coord";
        coord.style.left = "auto";
        coord.style.right = "3px";
        coord.textContent = file;
        cell.appendChild(coord);
      }

      cell.addEventListener("click", () => handleSquare(square));

      board.appendChild(cell);
    });
  });
}

// CLICK SQUARE
function handleSquare(square) {
  if (thinking || game.isGameOver()) return;
  if (game.turn() !== humanColor) return;

  const piece = game.get(square);

  if (!selected) {
    if (piece && piece.color === humanColor) {
      selected = square;
      legalTargets = game.moves({
        square: square,
        verbose: true
      });
      renderBoard();
    }
    return;
  }

  if (selected === square) {
    selected = null;
    legalTargets = [];
    renderBoard();
    return;
  }

  if (piece && piece.color === humanColor) {
    selected = square;
    legalTargets = game.moves({
      square: square,
      verbose: true
    });
    renderBoard();
    return;
  }

  const possible = legalTargets.find(m => m.to === square);

  if (!possible) {
    selected = null;
    legalTargets = [];
    renderBoard();
    return;
  }

  try {
    const move = game.move({
      from: selected,
      to: square,
      promotion: "q"
    });

    lastMove = {
      from: move.from,
      to: move.to
    };

    selected = null;
    legalTargets = [];

    renderBoard();
    updateStatus();

    if (!game.isGameOver()) {
      setTimeout(botMove, 350);
    }

  } catch (error) {
    selected = null;
    legalTargets = [];
    renderBoard();
  }
}

// COMPUTER MOVE
function botMove() {
  if (game.isGameOver() || thinking) return;
  if (game.turn() === humanColor) return;

  thinking = true;
  status.textContent = "Computer is thinking...";

  if (engineFailed || !engineReady) {
    thinking = false;
    randomBotMove();
    return;
  }

  engine.postMessage("ucinewgame");
  engine.postMessage("isready");

  // Wait for readyok before searching.
  const oldHandler = engine.onmessage;

  engine.onmessage = function(event) {
    const message = String(event.data);

    if (message === "readyok" && thinking) {
      engine.postMessage("position fen " + game.fen());

      const level = Number(slider.value);
      const time = 150 + level * 90;

      engine.postMessage(`go movetime ${time}`);
    }

    if (message.startsWith("bestmove")) {
      thinking = false;

      const move = message.split(" ")[1];

      if (move && move !== "(none)" && !game.isGameOver()) {
        try {
          const result = game.move({
            from: move.substring(0, 2),
            to: move.substring(2, 4),
            promotion: move.length > 4 ? move[4] : "q"
          });

          lastMove = {
            from: result.from,
            to: result.to
          };
        } catch (error) {
          randomBotMove();
          return;
        }
      }

      engine.onmessage = oldHandler;
      renderBoard();
      updateStatus();
    }
  };
}

// FALLBACK COMPUTER MOVE
function randomBotMove() {
  if (game.isGameOver() || game.turn() === humanColor) return;

  const moves = game.moves({ verbose: true });

  if (!moves.length) {
    updateStatus();
    return;
  }

  const move = moves[Math.floor(Math.random() * moves.length)];

  game.move({
    from: move.from,
    to: move.to,
    promotion: "q"
  });

  lastMove = {
    from: move.from,
    to: move.to
  };

  renderBoard();
  updateStatus();
}

// GAME STATUS
function updateStatus() {
  if (game.isCheckmate()) {
    status.textContent =
      game.turn() === humanColor
        ? "Checkmate! Computer wins."
        : "Checkmate! You win! 🏆";
    return;
  }

  if (game.isDraw()) {
    status.textContent = "Game drawn!";
    return;
  }

  if (game.isCheck()) {
    status.textContent = "Check! Your king is under attack.";
    return;
  }

  status.textContent =
    game.turn() === humanColor
      ? "Your turn. Make your move!"
      : "Computer's turn...";
}

// NEW GAME
function startNewGame() {
  game = new Chess();
  humanColor = colorChoice.value;
  flipped = humanColor === "b";
  selected = null;
  legalTargets = [];
  lastMove = null;
  thinking = false;

  games++;
  document.getElementById("gamesPlayed").textContent = games;

  renderBoard();
  updateStatus();

  if (engine && engineReady) {
    engine.postMessage("ucinewgame");
  }

  if (humanColor === "b") {
    setTimeout(botMove, 500);
  }
}

document.getElementById("newGame")
  .addEventListener("click", startNewGame);

document.getElementById("restart")
  .addEventListener("click", startNewGame);

// UNDO
document.getElementById("undo")
  .addEventListener("click", () => {
    if (thinking) return;

    if (game.history().length > 0) {
      game.undo();

      // Also undo the computer's previous move.
      if (
        game.history().length > 0 &&
        game.turn() === humanColor
      ) {
        game.undo();
      }

      lastMove = null;
      selected = null;
      legalTargets = [];

      renderBoard();
      updateStatus();
    }
  });

// FLIP BOARD
document.getElementById("flip")
  .addEventListener("click", () => {
    flipped = !flipped;
    renderBoard();
  });

// INITIALIZE
updateDifficulty();
renderBoard();
updateStatus();
loadEngine();
