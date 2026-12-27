import React from "react";
import { createRoot } from "react-dom/client";
import Account from "./components/Account.jsx";
import App from "./App.jsx";
import "./styles/style.css";
import "./styles/sidebar.css";
import "./styles/appearance.css";
import "./styles/account.css";
import "./styles/mobile.css";

const root = createRoot(document.getElementById("root"));
fetch("/api/journal")
  .then(async (r) => {
    if (r.status === 401) return root.render(<Account />);
    if (!r.ok) throw Error();
    const { user, journal } = await r.json();
    if (!user) throw Error();
    root.render(<App user={user} data={journal} />);
  })
  .catch(() => root.render(<Account unavailable />));
