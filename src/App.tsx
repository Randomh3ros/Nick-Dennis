import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { getSocket } from "./services/socket";
import { Room, User } from "./types";
import { LANGUAGES } from "./data/languages";
import { APRICOT_DECKS } from "./data/apricots";
import { v4 as uuidv4 } from "uuid";
import { Coins, Globe, Play, ShoppingBag, Trophy, X } from "lucide-react";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [view, setView] = useState<"menu" | "lobby" | "game" | "store">("menu");
  const [showAd, setShowAd] = useState(false);
  const [adTimer, setAdTimer] = useState(0);

  useEffect(() => {
    // Initialize user
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    } else {
      const newUser: User = {
        id: uuidv4(),
        username: `Player_${Math.floor(Math.random() * 1000)}`,
        points: 0,
        unlockedDecks: ["default"]
      };
      setUser(newUser);
      localStorage.setItem("user", JSON.stringify(newUser));
    }

    const socket = getSocket();
    socket.on("room_update", (updatedRoom: Room) => {
      setRoom(updatedRoom);
      if (updatedRoom.gameState === "playing" || updatedRoom.gameState === "judging" || updatedRoom.gameState === "results") {
        setView("game");
      }
    });

    socket.on("game_started", (startedRoom: Room) => {
      setRoom(startedRoom);
      setView("game");
    });

    socket.on("user_data", (userData: any) => {
      const formattedUser: User = {
        id: userData.id,
        username: userData.username,
        points: userData.points,
        unlockedDecks: userData.unlockedDecks
      };
      setUser(formattedUser);
      localStorage.setItem("user", JSON.stringify(formattedUser));
    });

    // 5-minute menu ad timer
    const interval = setInterval(() => {
      if (view === "menu" || view === "store") {
        setShowAd(true);
      }
    }, 300000); // 5 minutes

    if (user) {
      socket.emit("get_user", { userId: user.id, username: user.username });
    }

    return () => {
      socket.off("room_update");
      socket.off("game_started");
      socket.off("user_data");
      clearInterval(interval);
    };
  }, [view, user?.id]);

  const joinRoom = (roomId: string) => {
    if (!user) return;
    getSocket().emit("join_room", { roomId, username: user.username, userId: user.id });
    setView("lobby");
  };

  const createRoom = () => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    joinRoom(roomId);
  };

  const handleAdComplete = () => {
    setShowAd(false);
    if (user) {
      // If it was a store ad, we might want to track if it's the 1st or 2nd
      // For simplicity, let's just give the reward if they watch the long ad
      getSocket().emit("watch_ad_reward", { userId: user.id });
    }
  };

  return (
    <div className="min-h-screen bg-black text-purple-500 font-sans selection:bg-purple-900 border-4 border-red-600">
      <AnimatePresence>
        {showAd && (
          <AdModal onComplete={() => handleAdComplete()} />
        )}
      </AnimatePresence>

      <header className="p-6 flex justify-between items-center border-b-4 border-red-600 bg-black">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center shadow-[0_0_10px_rgba(255,0,0,0.5)] border-2 border-red-500">
            <span className="text-white font-bold text-xl">A</span>
          </div>
          <h1 className="text-2xl font-serif italic font-bold tracking-tight text-purple-400">Apples to Apricots</h1>
        </div>
        
        {user && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-black px-4 py-2 rounded-full border-2 border-red-500 shadow-[0_0_5px_rgba(168,85,247,0.4)]">
              <Coins className="w-4 h-4 text-purple-400" />
              <span className="font-mono font-bold text-purple-400">{user.points}</span>
            </div>
            <button 
              onClick={() => setView("store")}
              className="p-2 hover:bg-purple-900/20 rounded-full transition-colors border border-red-500"
            >
              <ShoppingBag className="w-6 h-6 text-purple-400" />
            </button>
          </div>
        )}
      </header>

      <main className="max-w-4xl mx-auto p-6">
        {view === "menu" && (
          <div className="flex flex-col gap-8 items-center py-12 relative overflow-hidden">
            {/* Decorative Images on sides */}
            <motion.img 
              initial={{ x: -100, opacity: 0, rotate: -20 }}
              animate={{ x: 0, opacity: 0.4, rotate: -10 }}
              src="https://ais-dev-qgbzvfkx6faike6wmjisxz-225238394989.us-east1.run.app/apricot.png"
              className="absolute left-[-10%] top-1/2 -translate-y-1/2 w-64 h-64 pointer-events-none hidden lg:block"
              alt=""
            />
            <motion.img 
              initial={{ x: 100, opacity: 0, rotate: 20 }}
              animate={{ x: 0, opacity: 0.4, rotate: 10 }}
              src="https://ais-dev-qgbzvfkx6faike6wmjisxz-225238394989.us-east1.run.app/apple.png"
              className="absolute right-[-10%] top-1/2 -translate-y-1/2 w-64 h-64 pointer-events-none hidden lg:block"
              alt=""
            />

            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center space-y-4 z-10"
            >
              <h2 className="text-5xl font-serif font-bold text-purple-400 drop-shadow-[0_0_8px_rgba(255,0,0,0.5)]">Ready for a laugh?</h2>
              <p className="text-purple-300/60 max-w-md">The ultimate card game for friends. Pick a theme, match the cards, and let the chaos begin.</p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-md">
              <button 
                onClick={createRoom}
                className="flex flex-col items-center gap-3 p-8 bg-black text-purple-400 rounded-3xl border-4 border-red-600 shadow-[0_0_15px_rgba(255,0,0,0.3)] hover:bg-purple-900 hover:text-white transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Play className="w-8 h-8 text-red-500" />
                <span className="font-bold text-lg">Create Game</span>
              </button>
              <button 
                onClick={() => {
                  const id = prompt("Enter Room ID:");
                  if (id) joinRoom(id.toUpperCase());
                }}
                className="flex flex-col items-center gap-3 p-8 bg-black border-4 border-red-600 rounded-3xl shadow-sm hover:border-purple-500 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Globe className="w-8 h-8 text-purple-500" />
                <span className="font-bold text-lg text-purple-400">Join Game</span>
              </button>
            </div>
          </div>
        )}

        {view === "lobby" && room && (
          <Lobby room={room} user={user!} onStart={(decks, lang) => {
            getSocket().emit("start_game", { roomId: room.id, decks, language: lang });
          }} />
        )}

        {view === "game" && room && (
          <Game room={room} user={user!} onAdTrigger={() => setShowAd(true)} />
        )}

        {view === "store" && user && (
          <Store user={user} setUser={setUser} onBack={() => setView("menu")} onWatchAd={() => setShowAd(true)} />
        )}
      </main>
    </div>
  );
}

function Lobby({ room, user, onStart }: { room: Room, user: User, onStart: (decks: string[], lang: string) => void }) {
  const [selectedDecks, setSelectedDecks] = useState<string[]>(["default"]);
  const [language, setLanguage] = useState("en");

  const toggleDeck = (id: string) => {
    if (id === "default") return;
    if (selectedDecks.includes(id)) {
      setSelectedDecks(selectedDecks.filter(d => d !== id));
    } else {
      setSelectedDecks([...selectedDecks, id]);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-black p-8 rounded-3xl border-4 border-red-600 shadow-[0_0_20px_rgba(255,0,0,0.2)] space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-3xl font-serif font-bold text-purple-400">Room: {room.id}</h2>
          <div className="bg-black text-purple-300 px-4 py-1 rounded-full text-sm font-bold border-2 border-red-600 shadow-[0_0_10px_rgba(168,85,247,0.2)]">
            {room.players.length} Players
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="font-bold text-purple-300/40 uppercase tracking-widest text-xs">Players</h3>
          <div className="flex flex-wrap gap-2">
            {room.players.map(p => (
              <div key={p.id} className="bg-black px-4 py-2 rounded-full font-medium border-2 border-red-600/50 text-purple-200 shadow-sm">
                {p.username} {p.userId === user.id && "(You)"}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-red-600/30">
          <div className="space-y-4">
            <h3 className="font-bold text-purple-300/40 uppercase tracking-widest text-xs">Language</h3>
            <select 
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full p-3 bg-black text-purple-200 border-2 border-red-600 rounded-xl font-medium outline-none focus:ring-2 focus:ring-purple-500 transition-all"
            >
              {LANGUAGES.map(l => (
                <option key={l.code} value={l.code} className="bg-black">{l.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            <h3 className="font-bold text-purple-300/40 uppercase tracking-widest text-xs">Themed Decks</h3>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(APRICOT_DECKS).map(deckId => {
                const isUnlocked = user.unlockedDecks.includes(deckId);
                const isSelected = selectedDecks.includes(deckId);
                return (
                  <button
                    key={deckId}
                    disabled={!isUnlocked}
                    onClick={() => toggleDeck(deckId)}
                    className={clsx(
                      "p-3 rounded-xl text-sm font-bold transition-all border-2",
                      isSelected ? "bg-purple-900 text-white border-red-600 shadow-[0_0_10px_rgba(255,0,0,0.3)]" : "bg-black border-red-600/20 text-purple-400/50",
                      !isUnlocked && "opacity-20 cursor-not-allowed"
                    )}
                  >
                    {deckId.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button 
          onClick={() => onStart(selectedDecks, language)}
          className="w-full py-4 bg-black text-purple-400 rounded-2xl font-bold text-lg border-4 border-red-600 shadow-lg hover:bg-purple-900 hover:text-white transition-all active:scale-[0.98]"
        >
          Start Game
        </button>
      </div>
    </div>
  );
}

function Game({ room, user, onAdTrigger }: { room: Room, user: User, onAdTrigger: () => void }) {
  const socket = getSocket();
  const me = room.players.find(p => p.userId === user.id);
  const isJudge = room.players[room.judgeIndex]?.userId === user.id;
  const hasSubmitted = room.submissions.some(s => s.playerId === socket.id);

  useEffect(() => {
    if (room.round > 1 && (room.round - 1) % 4 === 0 && room.gameState === "playing") {
      onAdTrigger();
    }
  }, [room.round]);

  const submitCard = (card: string) => {
    if (isJudge || hasSubmitted) return;
    socket.emit("submit_card", { roomId: room.id, card });
  };

  const pickWinner = (winnerId: string) => {
    if (!isJudge) return;
    socket.emit("pick_winner", { roomId: room.id, winnerId });
  };

  const nextRound = () => {
    socket.emit("next_round", { roomId: room.id });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center bg-black p-4 rounded-2xl border-4 border-red-600 shadow-[0_0_15px_rgba(255,0,0,0.2)]">
        <div className="flex items-center gap-4">
          <div className="bg-black text-purple-400 w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 border-red-600 shadow-[0_0_5px_rgba(168,85,247,0.3)]">
            {room.round}
          </div>
          <span className="font-bold text-purple-300/40 uppercase tracking-widest text-xs">Round</span>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold text-purple-300/40 uppercase tracking-widest">Judge</div>
          <div className="font-bold text-purple-400 drop-shadow-[0_0_5px_rgba(168,85,247,0.5)]">{room.players[room.judgeIndex]?.username}</div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-8">
        {/* The Apple Card (Phrase) */}
        <motion.div 
          layoutId="apple-card"
          className="w-64 h-80 bg-black text-white p-8 rounded-3xl border-4 border-red-600 shadow-[0_0_30px_rgba(255,0,0,0.3)] flex flex-col justify-center text-center relative overflow-hidden group"
        >
          <img 
            src="https://ais-dev-qgbzvfkx6faike6wmjisxz-225238394989.us-east1.run.app/apple.png" 
            className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-40 transition-opacity"
            alt=""
          />
          <p className="text-2xl font-serif font-bold leading-tight z-10 text-purple-100 drop-shadow-md">{room.currentApple}</p>
        </motion.div>

        {room.gameState === "playing" && (
          <div className="w-full space-y-6">
            <h3 className="text-center font-bold text-purple-300/40 uppercase tracking-widest text-sm">
              {isJudge ? "Waiting for players to submit..." : "Pick your best Apricot"}
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {me?.hand.map((card, i) => (
                <motion.button
                  key={i}
                  whileHover={{ y: -10, scale: 1.05 }}
                  disabled={isJudge || hasSubmitted}
                  onClick={() => submitCard(card)}
                  className={clsx(
                    "h-48 bg-black p-4 rounded-2xl border-2 border-red-600 text-sm font-bold flex flex-col justify-between text-left transition-all relative overflow-hidden group",
                    (isJudge || hasSubmitted) && "opacity-30 cursor-not-allowed"
                  )}
                >
                  <img 
                    src="https://ais-dev-qgbzvfkx6faike6wmjisxz-225238394989.us-east1.run.app/apricot.png" 
                    className="absolute inset-0 w-full h-full object-cover opacity-10 group-hover:opacity-30 transition-opacity"
                    alt=""
                  />
                  <span className="z-10 text-purple-200">{card}</span>
                  <div className="w-6 h-6 bg-black rounded-full flex items-center justify-center self-end z-10 border border-red-600">
                    <span className="text-[10px] text-red-500">🍑</span>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {room.gameState === "judging" && (
          <div className="w-full space-y-6">
            <h3 className="text-center font-bold text-purple-300/40 uppercase tracking-widest text-sm">
              {isJudge ? "Pick the funniest one!" : "Judge is choosing..."}
            </h3>
            <div className="flex flex-wrap justify-center gap-4">
              {room.submissions.map((s, i) => (
                <motion.button
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={isJudge ? { scale: 1.05, borderColor: "#ef4444" } : {}}
                  onClick={() => pickWinner(s.playerId)}
                  disabled={!isJudge}
                  className={clsx(
                    "w-48 h-64 bg-black p-6 rounded-2xl border-4 border-red-600 text-lg font-bold flex flex-col justify-center text-center transition-all relative overflow-hidden group shadow-[0_0_15px_rgba(168,85,247,0.1)]",
                    !isJudge && "cursor-default"
                  )}
                >
                  <img 
                    src="https://ais-dev-qgbzvfkx6faike6wmjisxz-225238394989.us-east1.run.app/apricot.png" 
                    className="absolute inset-0 w-full h-full object-cover opacity-10"
                    alt=""
                  />
                  <span className="z-10 text-purple-100">{s.card}</span>
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {room.gameState === "results" && (
          <div className="w-full text-center space-y-8">
            <motion.div 
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="space-y-4"
            >
              <Trophy className="w-16 h-16 text-purple-400 mx-auto drop-shadow-[0_0_10px_rgba(255,0,0,0.5)]" />
              <h3 className="text-4xl font-serif font-bold text-purple-300">{room.lastWinner} Won!</h3>
              <div className="max-w-sm mx-auto bg-black p-8 rounded-3xl border-4 border-red-600 relative overflow-hidden shadow-[0_0_30px_rgba(168,85,247,0.2)]">
                 <img 
                    src="https://ais-dev-qgbzvfkx6faike6wmjisxz-225238394989.us-east1.run.app/apricot.png" 
                    className="absolute inset-0 w-full h-full object-cover opacity-20"
                    alt=""
                  />
                <p className="text-2xl text-purple-100 font-bold z-10 relative">"{room.lastWinningCard}"</p>
              </div>
            </motion.div>
            
            {isJudge && (
              <button 
                onClick={nextRound}
                className="px-12 py-4 bg-black text-purple-400 rounded-2xl font-bold text-xl border-4 border-red-600 shadow-lg hover:bg-purple-900 hover:text-white transition-all"
              >
                Next Round
              </button>
            )}
          </div>
        )}

        {room.gameState === "game_over" && (
          <div className="w-full text-center space-y-8">
             <h2 className="text-5xl font-serif font-bold text-purple-400">Game Over!</h2>
             <div className="max-w-md mx-auto bg-black p-6 rounded-3xl border-4 border-red-600 shadow-xl">
               {room.players.sort((a, b) => b.score - a.score).map((p, i) => (
                 <div key={p.id} className="flex justify-between items-center py-3 border-b border-red-600/30 last:border-0">
                   <div className="flex items-center gap-3">
                     <span className="font-mono text-purple-300/40">#{i+1}</span>
                     <span className="font-bold text-purple-200">{p.username}</span>
                   </div>
                   <span className="font-mono font-bold text-purple-400">{p.score} pts</span>
                 </div>
               ))}
             </div>
             <button 
                onClick={() => window.location.reload()}
                className="px-12 py-4 bg-black text-purple-400 rounded-2xl font-bold text-xl border-4 border-red-600 shadow-lg hover:bg-purple-900 hover:text-white transition-all"
              >
                Back to Menu
              </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Store({ user, setUser, onBack, onWatchAd }: { user: User, setUser: (u: User) => void, onBack: () => void, onWatchAd: () => void }) {
  const buyDeck = (deckId: string) => {
    if (user.points >= 100 && !user.unlockedDecks.includes(deckId)) {
      const updatedUser = {
        ...user,
        points: user.points - 100,
        unlockedDecks: [...user.unlockedDecks, deckId]
      };
      setUser(updatedUser);
      localStorage.setItem("user", JSON.stringify(updatedUser));
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-black/5 rounded-full transition-colors border-2 border-red-600 shadow-sm">
          <X className="w-6 h-6 text-purple-400" />
        </button>
        <h2 className="text-3xl font-serif font-bold text-purple-400">Deck Store</h2>
      </div>

      <div className="bg-black text-white p-8 rounded-3xl border-4 border-red-600 shadow-[0_0_20px_rgba(168,85,247,0.1)] flex justify-between items-center relative overflow-hidden">
        <div className="space-y-1 z-10">
          <h3 className="text-xl font-bold text-purple-100">Need more points?</h3>
          <p className="text-purple-300/80">Watch 2 long ads to earn 3 points!</p>
        </div>
        <button 
          onClick={onWatchAd}
          className="bg-black text-purple-400 border-2 border-red-600 px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-purple-900 hover:text-white transition-all z-10"
        >
          Watch Ads
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.keys(APRICOT_DECKS).map(deckId => {
          const isUnlocked = user.unlockedDecks.includes(deckId);
          return (
            <div key={deckId} className="bg-black p-6 rounded-3xl border-4 border-red-600 shadow-sm flex justify-between items-center">
              <div>
                <h4 className="text-xl font-bold capitalize text-purple-300">{deckId}</h4>
                <p className="text-sm text-purple-400/60">Themed cards for {deckId} fans</p>
              </div>
              {isUnlocked ? (
                <div className="text-purple-500 font-bold border-2 border-purple-500/50 px-3 py-1 rounded-lg">Unlocked</div>
              ) : (
                <button 
                  onClick={() => buyDeck(deckId)}
                  disabled={user.points < 100}
                  className="bg-black text-purple-400 border-2 border-red-600 px-6 py-2 rounded-xl font-bold disabled:opacity-20 transition-all hover:bg-purple-900 hover:text-white"
                >
                  100 pts
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdModal({ onComplete }: { onComplete: () => void }) {
  const [timeLeft, setTimeLeft] = useState(15);

  useEffect(() => {
    if (timeLeft <= 0) {
      onComplete();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft(t => t - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black flex items-center justify-center p-6"
    >
      <div className="bg-black border-4 border-red-600 p-12 rounded-3xl max-w-4xl w-full text-center space-y-8 shadow-[0_0_50px_rgba(255,0,0,0.3)]">
        <div className="relative w-48 h-48 mx-auto">
          <svg className="w-full h-full transform -rotate-90">
            <circle
              cx="96"
              cy="96"
              r="80"
              stroke="currentColor"
              strokeWidth="16"
              fill="transparent"
              className="text-purple-900"
            />
            <circle
              cx="96"
              cy="96"
              r="80"
              stroke="currentColor"
              strokeWidth="16"
              fill="transparent"
              strokeDasharray={502.4}
              strokeDashoffset={502.4 * (timeLeft / 15)}
              className="text-red-600 transition-all duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center font-mono text-6xl font-bold text-purple-400">
            {timeLeft}
          </div>
        </div>
        <div className="space-y-4">
          <h3 className="text-5xl font-bold text-purple-100">Sponsored Content</h3>
          <p className="text-purple-400/60 text-3xl">Your game will resume shortly. Thank you for supporting Apples to Apricots!</p>
        </div>
        <div className="pt-8">
          <div className="h-4 w-full bg-purple-900 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 15, ease: "linear" }}
              className="h-full bg-red-600"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function clsx(...classes: any[]) {
  return classes.filter(Boolean).join(" ");
}
