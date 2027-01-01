import { currentUser, loadResources } from "./services/journal.js";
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
currentUser()
  .then(async user => {
    const data = await loadResources(user);
    root.render(<App user={user} data={data} />);
  })
  .catch(error => root.render(
    <Account
      unavailable={error.status !== 401}
      retryMessage={error.status === 429 ? error.message : undefined}
    />,
  ));
