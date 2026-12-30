// Copied from mrzli/project-template by its sync. Edit it there.
// The start-up of bin/dev, which src/dev.ts runs before the project's
// commands: it checks Bun's version, removes Git's repository variables from
// the environment, finds the owner folder, links the libraries, installs the
// tools' packages, and starts again after an install. It imports nothing from
// the tools' packages or from the project's code.
export { bunVersionProblemOrUndefined } from './bun-version';
export type { DevInput, DevOutput, ProcessEvents, StopSignal } from './dev-input';
export {
  installEffects,
  linkEffects,
  readText,
  runInherited,
  runStepCaptured,
  startProgram,
} from './effects';
export type { Channel, Relay } from './effects';
export { runCaptured, runPiped, runToFile } from './runners';
export { ensureToolPackages } from './install';
export { libraryLink, linkManifestLibraries, linksFolder } from './links';
export type { LinkAction, LinkEffects, LinkResult } from './links';
export { ignoringInterrupts } from './interrupts';
export { isRecord } from './is-record';
export { ensureNever } from './never';
export { findCheckout } from './checkout';
export { withoutVariables } from './environment';
export { findLocalGitVariables } from './local-git-variables';
export {
  couldNotStart,
  endedEnd,
  exitCodeOf,
  notStartedEnd,
  programEnd,
  signalExitCode,
  signalName,
} from './program-end';
export type { EndSignal } from './program-end';
export type {
  CapturedEnd,
  Environment,
  InheritedEnd,
  NotStarted,
  ProgramEnd,
  StartFailure,
  Step,
  StepEnd,
} from './steps';
export { isRestarted, restartEnvironment, startAction, withoutRestartMark } from './start';
export { parseWorktreeList } from './worktrees';
export type { Worktree } from './worktrees';
export { installWorkspace, workspacePackageFolders } from './workspace';
export type {
  LockfileMode,
  WorkspaceFindEffects,
  WorkspaceInstallEffects,
  WorkspacePackages,
} from './workspace';
