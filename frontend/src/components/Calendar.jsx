import { validDay } from "../utils/validation.js";
import React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Image } from "lucide-react";
import { date, shift, fmt, relativeDate } from "../utils/dates.js";
import { Artwork, bannerColor } from "./Artwork.jsx";

export default function Calendar({ day, today, pick, j, area, open }) {
  const monday = shift(day, -((date(day).getDay() + 6) % 7));
  const relative = relativeDate(day, today);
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
              type="date" min="0001-01-01" max="9999-12-31"
              aria-label="Choose date"
              value={day}
              onChange={(e) => validDay(e.target.value) && pick(e.target.value)}
              onClick={(e) => e.target.showPicker?.()}
            />
          </label>
          <button
            className="jumpToday"
            title="Go to today"
            onClick={() => pick(today)}
          >
            {relative}
          </button>
          <button title="Previous week" disabled={!validDay(shift(day,-7))} onClick={() => pick(shift(day, -7))}>
            <ChevronLeft />
          </button>
          <button title="Next week" disabled={!validDay(shift(day,7))} onClick={() => pick(shift(day, 7))}>
            <ChevronRight />
          </button>
        </section>
        <div className="days">
          {Array.from({ length: 7 }, (_, i) => {
            const d = shift(monday, i);
            if (!validDay(d)) return <span key={i} />;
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
