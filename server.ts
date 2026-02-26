import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import Database from "better-sqlite3";
import { APRICOT_DECKS } from "./src/data/apricots.ts";
import { APPLE_DECKS } from "./src/data/apples.ts";

const db = new Database("game.db");

// Initialize DB
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT,
    points INTEGER DEFAULT 0,
    unlocked_decks TEXT DEFAULT '["default"]'
  );
`);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

const PORT = 3000;

// Game State Management
const rooms = new Map();

function shuffle(array: any[]) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function getDeckCards(deckIds: string[], type: "apricots" | "apples") {
  const source = type === "apricots" ? APRICOT_DECKS : APPLE_DECKS;
  let cards: string[] = [];
  deckIds.forEach(id => {
    if (source[id]) cards = cards.concat(source[id]);
  });
  return shuffle([...cards]);
}

io.on("connection", (socket) => {
  socket.on("join_room", ({ roomId, username, userId }) => {
    socket.join(roomId);
    
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        id: roomId,
        players: [],
        gameState: "lobby",
        round: 0,
        judgeIndex: 0,
        currentApple: null,
        submissions: [],
        scores: {},
        apricotDeck: [],
        appleDeck: [],
        config: {
          language: "en",
          decks: ["default"]
        }
      });
    }

    const room = rooms.get(roomId);
    const player = {
      id: socket.id,
      userId,
      username,
      hand: [],
      score: 0
    };
    
    room.players.push(player);
    io.to(roomId).emit("room_update", room);
  });

  socket.on("start_game", ({ roomId, decks, language }) => {
    const room = rooms.get(roomId);
    if (room) {
      room.gameState = "playing";
      room.config.decks = decks;
      room.config.language = language;
      room.round = 1;
      room.apricotDeck = getDeckCards(decks, "apricots");
      room.appleDeck = getDeckCards(decks, "apples");
      
      // Deal initial hands
      room.players.forEach(p => {
        p.hand = room.apricotDeck.splice(0, 7);
      });
      
      // Pick first apple
      room.currentApple = room.appleDeck.pop();
      room.judgeIndex = 0;
      
      io.to(roomId).emit("game_started", room);
    }
  });

  socket.on("submit_card", ({ roomId, card }) => {
    const room = rooms.get(roomId);
    if (room) {
      const player = room.players.find(p => p.id === socket.id);
      if (player) {
        player.hand = player.hand.filter(c => c !== card);
        room.submissions.push({ playerId: socket.id, card });
        
        if (room.submissions.length === room.players.length - 1) {
          room.gameState = "judging";
          room.submissions = shuffle(room.submissions);
        }
        io.to(roomId).emit("room_update", room);
      }
    }
  });

  socket.on("pick_winner", ({ roomId, winnerId }) => {
    const room = rooms.get(roomId);
    if (room) {
      const winner = room.players.find(p => p.id === winnerId);
      if (winner) {
        winner.score += 2;
        const judge = room.players[room.judgeIndex];
        if (judge) judge.score += 2;
        
        // Update DB points for real persistence
        try {
          db.prepare("UPDATE users SET points = points + 2 WHERE id = ?").run(winner.userId);
          db.prepare("UPDATE users SET points = points + 2 WHERE id = ?").run(judge.userId);
        } catch (e) {
          console.error("DB Update Error", e);
        }

        room.gameState = "results";
        room.lastWinner = winner.username;
        room.lastWinningCard = room.submissions.find(s => s.playerId === winnerId).card;
        
        if (room.round >= 12) {
          room.gameState = "game_over";
        }
        
        io.to(roomId).emit("room_update", room);
      }
    }
  });

  socket.on("get_user", ({ userId, username }) => {
    let user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    if (!user) {
      db.prepare("INSERT INTO users (id, username) VALUES (?, ?)").run(userId, username);
      user = { id: userId, username, points: 0, unlocked_decks: '["default"]' };
    }
    socket.emit("user_data", {
      ...user,
      unlockedDecks: JSON.parse(user.unlocked_decks)
    });
  });

  socket.on("watch_ad_reward", ({ userId }) => {
    db.prepare("UPDATE users SET points = points + 3 WHERE id = ?").run(userId);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    socket.emit("user_data", {
      ...user,
      unlockedDecks: JSON.parse(user.unlocked_decks)
    });
  });

  socket.on("next_round", ({ roomId }) => {
    const room = rooms.get(roomId);
    if (room) {
      room.round++;
      room.judgeIndex = (room.judgeIndex + 1) % room.players.length;
      room.submissions = [];
      room.gameState = "playing";
      room.currentApple = room.appleDeck.pop();
      
      // Replenish hands
      room.players.forEach(p => {
        if (p.hand.length < 7) {
          p.hand.push(room.apricotDeck.pop());
        }
      });
      
      io.to(roomId).emit("room_update", room);
    }
  });

  socket.on("disconnect", () => {
    rooms.forEach((room, roomId) => {
      room.players = room.players.filter(p => p.id !== socket.id);
      if (room.players.length === 0) {
        rooms.delete(roomId);
      } else {
        io.to(roomId).emit("room_update", room);
      }
    });
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve("dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve("dist/index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
