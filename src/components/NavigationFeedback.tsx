import type { Maneuver, Route } from "@/types/campus";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Speech from "expo-speech";
import { useEffect, useId, useRef } from "react";

export function NavigationFeedback({
  route,
  cue,
  manual,
}: {
  route: Route;
  cue?: Maneuver;
  manual: boolean;
}) {
  const wakeTag = useId();
  const announced = useRef(new Set<Maneuver>());

  useEffect(() => {
    void activateKeepAwakeAsync(wakeTag).catch(() => {});
    return () => {
      void deactivateKeepAwake(wakeTag).catch(() => {});
    };
  }, [wakeTag]);

  useEffect(() => {
    announced.current.clear();
    return () => {
      void Speech.stop().catch(() => {});
    };
  }, [route]);

  useEffect(() => {
    if (!cue || (!manual && announced.current.has(cue))) return;
    let current = true;
    void Speech.stop()
      .catch(() => {})
      .then(() => {
        if (!current) return;
        announced.current.add(cue);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => {},
        );
        Speech.speak(cue.text);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [route, cue, manual]);

  return null;
}
