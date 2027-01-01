import React from "react";
import {
  BookOpen,
  NotebookPen,
  History,
  Route,
  Target,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  Plus,
  Palette,
  LogOut,
  Check,
  Ellipsis,
} from "lucide-react";
import { accountRequest } from "./Account.jsx";

export const pages = ["Daily log", "History", "Goals", "Reviews", "Roadmaps"];
export function JournalNav({ page, go }) {
  return (
    <nav aria-label="Journal">
      {[NotebookPen, History, Target, ListChecks, Route].map((Icon, i) => (
        <button
          key={i}
          aria-current={page === i ? "page" : undefined}
          onClick={() => go(i)}
        >
          <Icon />
          {pages[i]}
        </button>
      ))}
    </nav>
  );
}
export default function Sidebar({
  collapsed,
  toggle,
  page,
  go,
  open,
  areas,
  areaColors,
  manage,
  area,
  filter,
  user,
  fail,
}) {
  const title = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const toggleButton = (
    <button
      className="toggle"
      aria-controls="sidebar"
      aria-expanded={!collapsed}
      title={title}
      aria-label={title}
      onClick={toggle}
    >
      {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
    </button>
  );
  if (collapsed) return <div className="rail">{toggleButton}</div>;
  return (
    <aside id="sidebar">
      <div className="sideTop">
        <strong>
          <i>
            <BookOpen />
          </i>
          Career Journal
        </strong>
        {toggleButton}
      </div>
      <JournalNav page={page} go={go} />
      <section>
        <small>AREAS</small>
        <button title="New area" onClick={() => open("New area")}>
          <Plus />
        </button>
      </section>
      <nav className="areas" aria-label="Areas">
        {["", ...areas].map((a, i) => (
          <div className="areaRow" key={a}>
            <button aria-pressed={a === area} onClick={() => filter(a)}>
              {i ? <b style={{ background: areaColors[a] }} /> : <Layers />}
              <span>{a || "All areas"}</span>
              {area === a && <Check />}
            </button>
            {a && (
              <button
                className="manageArea"
                aria-label={"Edit area " + a}
                title={"Edit area " + a}
                onClick={() => manage(a)}
              >
                <Ellipsis />
              </button>
            )}
          </div>
        ))}
      </nav>
      <footer>
        <button title="Appearance" onClick={() => open("Appearance")}>
          <Palette />
          Appearance
        </button>
        <div className="profile">
          <span>{user.email[0].toUpperCase()}</span>
          <div title={user.email}>{user.email}</div>
          <button
            aria-label="Sign out"
            title="Sign out"
            onClick={() =>
              accountRequest("logout").catch((error) =>
                fail(error.status === 429 ? error.message : "Could not sign out. Please try again."),
              )
            }
          >
            <LogOut />
          </button>
        </div>
      </footer>
    </aside>
  );
}
