/**
 * The recorded orientation lessons. Put each video's address in `video` when it is ready: an .mp4/.webm file plays in the
 * page, anything else (a YouTube or Vimeo embed link) opens in a frame. Until then the lesson shows "Video coming soon".
 */
export const ORIENTATION_MODULES: readonly { id: "why" | "talking" | "spotting" | "reporting"; title: string; duration: string; video: string | null }[] = [
  { id: "why", title: "Why we do this", duration: "4 min", video: null },
  { id: "talking", title: "Talking with young adults", duration: "8 min", video: null },
  { id: "spotting", title: "Spotting a worry", duration: "7 min", video: null },
  { id: "reporting", title: "What to do if something feels wrong", duration: "6 min", video: null },
];

export type OrientationModuleId = (typeof ORIENTATION_MODULES)[number]["id"];

export function isOrientationModuleId(value: string): value is OrientationModuleId {
  return ORIENTATION_MODULES.some((module) => module.id === value);
}

export function allOrientationModulesComplete(completed: readonly string[]): boolean {
  return ORIENTATION_MODULES.every((module) => completed.includes(module.id));
}
