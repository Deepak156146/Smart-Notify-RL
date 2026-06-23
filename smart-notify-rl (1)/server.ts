import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { globalAgent } from "./src/lib/rl/agent";
import { State, Action, NotificationEnv, TimeOfDay, UserActivity, NotificationType, HistoryResponse } from "./src/lib/rl/env";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/predict", async (req, res) => {
    try {
      const state = req.body as State;
      const action = await globalAgent.getAction(state);
      res.json({ action, state });
    } catch (error) {
      res.status(500).json({ error: "Prediction failed" });
    }
  });

  app.post("/api/train", async (req, res) => {
    try {
      const { state, action, reward, nextState, done } = req.body;
      await globalAgent.trainStep(state, action, reward, nextState, done);
      res.json({ success: true, metrics: globalAgent.getMetrics() });
    } catch (error) {
      res.status(500).json({ error: "Training failed" });
    }
  });

  app.get("/api/metrics", (req, res) => {
    res.json(globalAgent.getMetrics());
  });

  // Simulation API: Pre-train with some random data
  app.post("/api/simulate", async (req, res) => {
    const episodes = req.body.episodes || 10;
    let currentHistory: State[] = [];
    
    for (let i = 0; i < episodes; i++) {
        const state: State = {
            time: Math.floor(Math.random() * 3),
            activity: Math.floor(Math.random() * 3),
            type: Math.floor(Math.random() * 3),
            history: Math.floor(Math.random() * 3)
        };
        
        const historyContext = [...currentHistory, state].slice(-4);
        const action = await globalAgent.getAction(historyContext);
        
        const userClicked = Math.random() > 0.6; // Slightly biased towards clicks for training
        const reward = NotificationEnv.calculateReward(state, action, userClicked);
        
        const nextState: State = {
             time: (state.time + 1) % 3,
             activity: Math.floor(Math.random() * 3),
             type: Math.floor(Math.random() * 3),
             history: userClicked ? HistoryResponse.CLICKED : HistoryResponse.IGNORED
        };
        const nextHistoryContext = [...historyContext, nextState].slice(-4);
        
        await globalAgent.trainStep(historyContext, action, reward, nextHistoryContext, true);
        currentHistory = historyContext;
    }
    res.json({ message: `Simulated ${episodes} episodes`, metrics: globalAgent.getMetrics() });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
