import type { InjectionKey } from "vue";
import type { GiveUpFace, GiveUpMotion, GiveUpPart } from "../utils/give-up-moment";
// Vue is imported explicitly and the module by relative path: a component test imports this file without Nuxt's auto-imports.
import { inject, onBeforeUnmount, onMounted, provide } from "vue";
import { facesInView, playGiveUpMoment } from "../utils/give-up-moment";

// The give-up moment's Faces (C06, C07; spec #763): a surface that plays the moment (the Workspace, the Shared View)
// provides the set, and every `UiFace` under it joins it while mounted. A Face on any other surface (the Overlay, the
// Landing) finds none and takes no part.
const FACES: InjectionKey<Set<GiveUpFace>> = Symbol("give-up-faces");

/**
 * Gathers the Faces under the calling component for the give-up moment.
 * @returns the Faces mounted under it, kept up to date
 */
export function provideGiveUpFaces(): Set<GiveUpFace> {
  const faces = new Set<GiveUpFace>();
  provide(FACES, faces);
  return faces;
}

/**
 * Plays the give-up moment on a surface (`playGiveUpMoment`), with its Faces that show in the window now.
 * @param m the surface's motion instance
 * @param faces the surface's Faces (`provideGiveUpFaces`)
 * @param lead when Winniebert's breath starts, in ms from now (`GIVE_UP_LEAD`)
 * @param summary the summary: its pill pops and its Winniebert sighs
 */
export function playGiveUpInView(m: GiveUpMotion, faces: Set<GiveUpFace>, lead: number, summary: GiveUpPart | null | undefined) {
  playGiveUpMoment(m, {
    lead,
    summary,
    faces: facesInView(faces, window.innerHeight),
  });
}

/**
 * A Face joins the give-up moment of the surface it is on, if that surface plays one.
 * @param face the Face's element and its part
 */
export function useGiveUpFace(face: GiveUpFace) {
  const faces = inject(FACES, null);
  if (!faces)
    return;
  onMounted(() => faces.add(face));
  onBeforeUnmount(() => faces.delete(face));
}
