/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum TimeOfDay {
  MORNING = 0,
  AFTERNOON = 1,
  NIGHT = 2,
}

export enum UserActivity {
  WORKING = 0,
  IDLE = 1,
  SLEEPING = 2,
}

export enum NotificationType {
  SOCIAL = 0,
  WORK = 1,
  URGENT = 2,
}

export enum HistoryResponse {
  CLICKED = 0,
  IGNORED = 1,
  DELAYED = 2,
}

export interface State {
  time: TimeOfDay;
  activity: UserActivity;
  type: NotificationType;
  history: HistoryResponse;
}

export enum Action {
  SEND_NOW = 0,
  DELAY = 1,
  SUPPRESS = 2,
}

export class NotificationEnv {
  static getStateVector(states: State | State[]): number[] {
    const stateList = Array.isArray(states) ? states : [states];
    
    // We want exactly 4 states (current + 3 history)
    // Pad with empty/dummy states if history is short
    const paddedStates = [...stateList];
    while (paddedStates.length < 4) {
      paddedStates.unshift({
        time: TimeOfDay.MORNING,
        activity: UserActivity.IDLE,
        type: NotificationType.SOCIAL,
        history: HistoryResponse.CLICKED
      });
    }
    
    // Only take the last 4 if more are provided
    const finalStates = paddedStates.slice(-4);

    const fullVector: number[] = [];
    for (const state of finalStates) {
      const vector = new Array(12).fill(0);
      vector[state.time] = 1;
      vector[3 + state.activity] = 1;
      vector[6 + state.type] = 1;
      vector[9 + state.history] = 1;
      fullVector.push(...vector);
    }
    
    return fullVector;
  }

  static calculateReward(state: State, action: Action, userClicked: boolean): number {
    if (action === Action.SUPPRESS) {
      // Small penalty for missing a notification, but avoids disturbance
      return -1;
    }

    if (action === Action.DELAY) {
      // Neutral if delayed, but if it's urgent it might be bad
      return state.type === NotificationType.URGENT ? -2 : 0;
    }

    // Action is SEND_NOW
    if (userClicked) {
      if (state.activity === UserActivity.SLEEPING || state.activity === UserActivity.WORKING) {
        // Even if clicked, if it disturbed them it's slightly less good but still a click
        return 10; 
      }
      return 10;
    } else {
      // Ignored
      if (state.activity === UserActivity.SLEEPING || state.activity === UserActivity.WORKING) {
        return -10; // High penalty for disturbance during important times
      }
      return -5; // General penalty for noise
    }
  }

  // Bonus reward for delayed notification later clicked
  static getDelayedReward(): number {
    return 2;
  }
}
