// Copied from mrzli/project-template by its sync. Edit it there.
import {
  endedEnd,
  type Environment,
  type InheritedEnd,
  notStartedEnd,
  startProgram,
  type Step,
} from '../bootstrap';

const stopSignals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

// What takes the signals that stop this process.
export interface StopEvents {
  readonly on: (signal: NodeJS.Signals, listener: () => void) => unknown;
  readonly off: (signal: NodeJS.Signals, listener: () => void) => unknown;
}

// Runs the step in environment with the terminal's input and output until it
// ends, and passes on to it the signals that stop this process, so that a
// server never outlives the program that started it.
export async function runStoppable(
  step: Step,
  environment: Environment,
  events: StopEvents,
): Promise<InheritedEnd> {
  const start = await startProgram(step, environment, {
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (start.kind === 'not-started') {
    return notStartedEnd(start.end);
  }
  const { child } = start;
  const listeners = stopSignals.map((signal) => ({
    signal,
    stop: (): void => {
      child.kill(signal);
    },
  }));
  for (const { signal, stop } of listeners) {
    events.on(signal, stop);
  }
  try {
    return endedEnd(await child.exited, child.signalCode);
  } finally {
    for (const { signal, stop } of listeners) {
      events.off(signal, stop);
    }
  }
}
