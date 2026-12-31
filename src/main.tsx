import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { I18nProvider } from "./i18n/I18nProvider";
import { resolveHomeLocale, setActiveLocale } from "./i18n/runtime";
import { sharedGlobalSettingsStore } from "./prefs/globalSettings";
import { mountLearnDebug } from "./learn/debug";

setActiveLocale(resolveHomeLocale(sharedGlobalSettingsStore().get().system.locale));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);

if (import.meta.env.DEV) mountLearnDebug();
