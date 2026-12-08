"use client";

import { useEffect, useRef, useState } from "react";

export function useExamTimer(
  initialSeconds: number,
  active: boolean,
  onTimeout: () => void,
) {
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const timeoutFired = useRef(false);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    setRemainingSeconds(initialSeconds);
    timeoutFired.current = false;
  }, [initialSeconds]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          if (!timeoutFired.current) {
            timeoutFired.current = true;
            onTimeoutRef.current();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formatted = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return { remainingSeconds, formatted };
}
