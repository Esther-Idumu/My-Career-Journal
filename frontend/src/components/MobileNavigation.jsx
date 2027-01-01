import React, { useEffect, useRef } from "react";
import {
  BookOpen,
  Settings,
  Layers,
  ChevronDown,
  Check,
  Pencil,
  Plus,
  Palette,
  LogOut,
  X,
} from "lucide-react";
import { accountRequest } from "./Account.jsx";
import { JournalNav } from "./Sidebar.jsx";

export default function MobileNavigation({
  page,
  go,
  area,
  areas,
  areaColors,
  filter,
  manage,
  open,
  fail,
  user,
}) {
  const settings = useRef(null);
  const picker = useRef(null);
  function choose(name) {
    picker.current.close();
    filter(name);
  }
  function launch(ref, action) {
    ref.current.close();
    action();
  }
  return (
    <>
      <div className="mobileBar">
        <strong>
          <i>
            <BookOpen />
          </i>
          Career Journal
        </strong>
        <button
          aria-label="Settings"
          onClick={() => settings.current.showModal()}
        >
          <Settings />
        </button>
      </div>
      <JournalNav
        page={page}
        go={(index) => {
          go(index);
          window.scrollTo(0, 0);
        }}
      />
      <dialog ref={settings} className="mobileSheet" aria-label="Settings">
        <section>
          <h2>Settings</h2>
          <button
            aria-label="Close settings"
            onClick={() => settings.current.close()}
          >
            <X />
          </button>
        </section>
        <p>{user.email}</p>
        <button onClick={() => launch(settings, () => open("Appearance"))}>
          <Palette />
          Appearance
        </button>
        <button onClick={() => launch(settings, () => open("Artwork"))}>
          <BookOpen />
          Calendar artwork
        </button>
        <button
          onClick={() =>
            launch(settings, () =>
              accountRequest("logout").catch((error) =>
                fail(error.status === 429 ? error.message : "Could not sign out. Please try again."),
              ),
            )
          }
        >
          <LogOut />
          Sign out
        </button>
      </dialog>
      <dialog ref={picker} className="mobileSheet" aria-label="Filter by area">
        <section>
          <h2>Filter by area</h2>
          <button
            aria-label="Close areas"
            onClick={() => picker.current.close()}
          >
            <X />
          </button>
        </section>
        {["", ...areas].map((name) => (
          <div className="areaRow" key={name}>
            <button aria-pressed={name === area} onClick={() => choose(name)}>
              {name ? (
                <b style={{ background: areaColors[name] }} />
              ) : (
                <Layers />
              )}
              <span>{name || "All areas"}</span>
              {name === area && <Check />}
            </button>
            {name && (
              <button
                aria-label={"Edit area " + name}
                onClick={() => launch(picker, () => manage(name))}
              >
                <Pencil />
              </button>
            )}
          </div>
        ))}
        <button onClick={() => launch(picker, () => open("New area"))}>
          <Plus />
          New area
        </button>
      </dialog>
      <button
        className="mobileFilter outline"
        aria-haspopup="dialog"
        aria-label={"Filter by area: " + (area || "All areas")}
        onClick={() => picker.current.showModal()}
      >
        {area ? <b style={{ background: areaColors[area] }} /> : <Layers />}
        <span>{area || "All areas"}</span>
        <ChevronDown />
      </button>
    </>
  );
}

export function useMobile() {
  const query = "(max-width: 900px)";
  const [mobile, setMobile] = React.useState(
    () => window.matchMedia?.(query).matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return mobile;
}
