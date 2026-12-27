import { useEffect, useState } from "react";
import { iso } from "../utils/dates.js";

export default function useToday() {
  const [today, setToday] = useState(() => iso(new Date()));

  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setToday(iso(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight - now);
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return today;
}
