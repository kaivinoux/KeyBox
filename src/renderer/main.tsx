import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.js";
import { AutoTypePicker } from "./components/AutoTypePicker.js";
import { I18nProvider } from "./i18n/I18nContext.js";
import { installPlatformBridge } from "./platform/androidBridge.js";
import "./index.css";

installPlatformBridge();

const isPickerMode = window.location.hash === "#picker";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <I18nProvider>
      {isPickerMode ? <AutoTypePicker /> : <App />}
    </I18nProvider>
  </React.StrictMode>,
);
