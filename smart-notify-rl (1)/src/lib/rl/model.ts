/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as tf from '@tensorflow/tfjs';

export class DQNModel {
  private model: tf.LayersModel;

  constructor(inputSize: number = 48, actionSize: number = 3) {
    this.model = tf.sequential({
      layers: [
        tf.layers.dense({ units: 24, activation: 'relu', inputShape: [inputSize] }),
        tf.layers.dense({ units: 24, activation: 'relu' }),
        tf.layers.dense({ units: actionSize, activation: 'linear' }),
      ],
    });

    this.model.compile({
      optimizer: tf.train.adam(0.001),
      loss: 'meanSquaredError',
    });
  }

  predict(stateVector: number[]): tf.Tensor {
    return tf.tidy(() => {
      const input = tf.tensor2d([stateVector]);
      return this.model.predict(input) as tf.Tensor;
    });
  }

  async train(states: number[][], targets: number[][]) {
    const x = tf.tensor2d(states);
    const y = tf.tensor2d(targets);
    await this.model.fit(x, y, { epochs: 1, verbose: 0 });
    x.dispose();
    y.dispose();
  }

  copyWeightsFrom(otherModel: DQNModel) {
    this.model.setWeights(otherModel.model.getWeights());
  }

  async save(path: string) {
    // In browser or node environment, specific storage needed
    // For this context, we will mock saving to a variable or local storage
    console.log('Model saving simulation at:', path);
  }

  getModel(): tf.LayersModel {
    return this.model;
  }
}

export class ReplayBuffer {
  private buffer: Array<{
    state: number[];
    action: number;
    reward: number;
    nextState: number[];
    done: boolean;
  }> = [];
  private maxSize: number;

  constructor(maxSize: number = 2000) {
    this.maxSize = maxSize;
  }

  push(experience: { state: number[]; action: number; reward: number; nextState: number[]; done: boolean }) {
    if (this.buffer.length >= this.maxSize) {
      this.buffer.shift();
    }
    this.buffer.push(experience);
  }

  sample(batchSize: number) {
    const indices = Array.from({ length: batchSize }, () => Math.floor(Math.random() * this.buffer.length));
    return indices.map(i => this.buffer[i]);
  }

  get length() {
    return this.buffer.length;
  }
}
