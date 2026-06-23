/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DQNModel, ReplayBuffer } from './model';
import { Action, NotificationEnv, State } from './env';
import * as tf from '@tensorflow/tfjs';

export class NotificationAgent {
  private model: DQNModel;
  private targetModel: DQNModel;
  private memory: ReplayBuffer;
  private epsilon: number = 1.0;
  private epsilonMin: number = 0.05;
  private epsilonDecay: number = 0.995;
  private gamma: number = 0.95;
  private batchSize: number = 32;

  private stats = {
    totalRewards: [] as number[],
    avgLoss: [] as number[],
    episodes: 0,
  };

  constructor() {
    this.model = new DQNModel();
    this.targetModel = new DQNModel();
    this.targetModel.copyWeightsFrom(this.model);
    this.memory = new ReplayBuffer();
  }

  async getAction(state: State | State[]): Promise<Action> {
    if (Math.random() < this.epsilon) {
      return Math.floor(Math.random() * 3) as Action;
    }
    const stateVector = NotificationEnv.getStateVector(state);
    const prediction = this.model.predict(stateVector);
    const action = (await prediction.argMax(1).data())[0];
    prediction.dispose();
    return action as Action;
  }

  remember(state: State | State[], action: Action, reward: number, nextState: State | State[], done: boolean) {
    this.memory.push({
      state: NotificationEnv.getStateVector(state),
      action,
      reward,
      nextState: NotificationEnv.getStateVector(nextState),
      done,
    });
  }

  async replay() {
    if (this.memory.length < this.batchSize) return;

    const samples = this.memory.sample(this.batchSize);
    const states: number[][] = [];
    const targets: number[][] = [];

    for (const sample of samples) {
      const target = (await this.model.predict(sample.state).data()) as unknown as number[];
      if (sample.done) {
        target[sample.action] = sample.reward;
      } else {
        const nextQ = (await this.targetModel.predict(sample.nextState).data()) as unknown as number[];
        target[sample.action] = sample.reward + this.gamma * Math.max(...nextQ);
      }
      states.push(sample.state);
      targets.push(Array.from(target));
    }

    await this.model.train(states, targets);

    if (this.epsilon > this.epsilonMin) {
      this.epsilon *= this.epsilonDecay;
    }

    this.stats.episodes++;
    if (this.stats.episodes % 10 === 0) {
      this.targetModel.copyWeightsFrom(this.model);
    }
  }

  getMetrics() {
    return {
      epsilon: this.epsilon,
      memorySize: this.memory.length,
      episodes: this.stats.episodes,
    };
  }

  async trainStep(state: State | State[], action: Action, reward: number, nextState: State | State[], done: boolean) {
    this.remember(state, action, reward, nextState, done);
    await this.replay();
  }
}

// Singleton for API usage
export const globalAgent = new NotificationAgent();
