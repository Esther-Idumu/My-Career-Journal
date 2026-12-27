import React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Image } from "lucide-react";
import { date, shift, fmt } from "../utils/dates.js";
import { Artwork, bannerColor } from "./Artwork.jsx";

export default function Calendar({ day, today, pick, j, area, open }) {
  const monday = shift(day, -((date(day).getDay() + 6) % 7));
  const includesToday = monday <= today && today <= shift(monday, 6);
  const desk = j.scene === "Desk";
  return (
    <div
      className={desk ? "week journalDesk" : "week"}
      style={{ "--paper": desk ? "var(--deskPaper)" : bannerColor(j.palette) }}
    >
      <div className="art">
        <Artwork scene={j.scene} palette={j.palette} />
      </div>
      <button
        className="changeArt"
        title="Change calendar artwork"
        onClick={() => open("Artwork")}
      >
        <Image />
      </button>
      <div className="calendar">
        <section>
          <label className="month">
            <CalendarDays />
            {fmt(day, { month: "long", year: "numeric" })}
            <input
              type="date"
              aria-label="Choose date"
              value={day}
              onChange={(e) => e.target.value && pick(e.target.value)}
              onClick={(e) => e.target.showPicker?.()}
            />
          </label>
          {!includesToday && (
            <button className="jumpToday" onClick={() => pick(today)}>
              Today
            </button>
          )}
          <button title="Previous week" onClick={() => pick(shift(day, -7))}>
            <ChevronLeft />
          </button>
          <button title="Next week" onClick={() => pick(shift(day, 7))}>
            <ChevronRight />
          </button>
        </section>
        <div className="days">
          {Array.from({ length: 7 }, (_, i) => {
            const d = shift(monday, i);
            return (
              <button
                key={d}
                aria-pressed={day === d}
                aria-current={d === today ? "date" : undefined}
                className={day === d ? "primary" : ""}
                onClick={() => pick(d)}
              >
                {fmt(d, { weekday: "short" })}
                <strong>{+d.slice(-2)}</strong>
                {d === today && <span className="todayBadge">Today</span>}
                <span className="entryDot">
                  {j.entries.some(
                    (x) => x.day === d && (!area || x.area === area),
                  )
                    ? "•"
                    : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
