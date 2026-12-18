export type BirdState = 'IDLE' | 'SEARCHING' | 'FLYING' | 'LANDING' | 'PERCHING' | 'BUILDING_NEST';
export type SquirrelState = 'IDLE' | 'WANDERING' | 'COLLECTING_NUTS' | 'CLIMBING' | 'STORING_NUTS';

export class AdvancedWildlifeAI {
  public static updateBirdState(currentState: BirdState, time: number): BirdState {
    const rand = Math.sin(time * 13.5) * Math.cos(time * 7.2);
    if (rand > 0.8) return 'FLYING';
    if (rand < -0.8) return 'SEARCHING';
    if (rand > 0.4 && rand < 0.6) return 'BUILDING_NEST';
    return currentState;
  }

  public static updateSquirrelState(currentState: SquirrelState, time: number): SquirrelState {
    const rand = Math.sin(time * 9.1) * Math.cos(time * 4.3);
    if (rand > 0.7) return 'CLIMBING';
    if (rand < -0.7) return 'COLLECTING_NUTS';
    if (rand > 0.3 && rand < 0.5) return 'STORING_NUTS';
    return currentState;
  }
}
