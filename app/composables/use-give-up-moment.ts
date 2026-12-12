import type { GiveUpPart } from "~/utils/give-up-moment";
import { useWinnieStore } from "~/stores/winnies";
import { facesInView, GIVE_UP_LEAD, playGiveUpMoment } from "~/utils/give-up-moment";
import { provideGiveUpFaces } from "./use-give-up-faces";

/**
 * The Workspace's give-up moment (C06): the Owner's own give up starts it 160 ms after the hold's end, one from another
 * device 300 ms into the summary's change highlight (04c). A Winnie loaded Given up plays none: the store tells only a
 * give up it saw happen (`giveUps`). Called in the Workspace page's setup, above the rows.
 * @param summary the summary's container
 */
export function useGiveUpMoment(summary: () => GiveUpPart | null | undefined) {
  const winnieStore = useWinnieStore();
  const m = useWinniesMotion();
  const faces = provideGiveUpFaces();
  watch(() => winnieStore.giveUps, (news) => {
    playGiveUpMoment(m, {
      lead: news.elsewhere
        ? GIVE_UP_LEAD.elsewhere
        : GIVE_UP_LEAD.own,
      summary: summary(),
      faces: facesInView(faces, window.innerHeight),
    });
  }, { flush: "post" });
}
