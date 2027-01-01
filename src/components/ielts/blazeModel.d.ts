import type * as THREE from 'three';

export type BlazeMove = 'greet' | 'jump' | 'cheer' | 'dance' | 'clap' | 'laugh' | 'sigh';
export type BlazeMood = 'happy' | 'sleepy' | 'cheer' | 'weak';

export interface BlazeModel {
  /** Feet stand on y = -1; the flame tip reaches about y = 1.65. */
  object: THREE.Group;
  /** Advance to time `t` (seconds); `dt` is the time since the last call. */
  update(t: number, dt?: number): void;
  play(move: BlazeMove): void;
  setMood(mood: BlazeMood): void;
  /** 0..1 for a moment after a landing: a short punch for the camera. */
  readonly kick: number;
  readonly busy: boolean;
  moves: BlazeMove[];
  dispose(): void;
}

export function createBlaze(options?: {
  palette?: 'fire' | 'blue';
  /** 1 = every effect, 0.5 = thinned out for the Light setting. */
  effects?: number;
  /** Called on the beats worth a sound or a vibration. */
  onBeat?: ((kind: 'impact' | 'clap') => void) | null;
}): BlazeModel;
