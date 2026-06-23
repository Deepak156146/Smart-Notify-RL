# Smart Notification Manager (Reinforcement Learning)

This project implements a Smart Notification Manager using **Reinforcement Learning (DQN)**. It learns to optimally Send, Delay, or Suppress notifications based on user context (Time, Activity, Type, History).

## Tech Stack
- **Frontend**: React, Tailwind CSS, Recharts (Visualization), Lucide (Icons)
- **Backend**: Express.js (Node.js)
- **AI/ML**: TensorFlow.js (Running on the server)

## Features
- **Temporal Context**: The agent considers the last 4 user interactions to make decisions.
- **DQN Agent**: Implements Deep Q-Network with experience replay and target networks.
- **Simulation**: Train the model quickly with a built-in simulation engine.
- **Dashboard**: Real-time graph of reward trends and epsilon (exploration) decay.

## How to Run Locally

1. **Prerequisites**: Ensure you have [Node.js](https://nodejs.org/) installed.
2. **Install Dependencies**:
   ```bash
   npm install
   ```
3. **Start Development Server**:
   ```bash
   npm run dev
   ```
4. **Access the App**: Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure
- `server.ts`: Main entry point (Express + Vite Middleware).
- `src/lib/rl/`: Reinforcement Learning logic.
  - `env.ts`: One-hot encoding and reward function.
  - `model.ts`: TensorFlow.js DQN architecture.
  - `agent.ts`: Training loop and action selection.
- `src/App.tsx`: React dashboard.

## API Endpoints
- `POST /api/predict`: Get action based on state history.
- `POST /api/train`: Submit user feedback to improve the model.
- `GET /api/metrics`: Check learning progress.
- `POST /api/simulate`: Accelerate learning with bulk random data.
