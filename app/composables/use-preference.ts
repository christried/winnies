/**
 * The Preference of whoever is looking (GLOSSARY): theme and Reduce motion, what the device asks for, and the two
 * setters that apply a choice at once and save it. One instance per app, made by `plugins/preference.ts`.
 * @returns The Preference's state and setters.
 */
export function usePreference() {
  return useNuxtApp().$preference;
}
