import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import 'react-widgets/styles.css';
import 'react-datepicker/dist/react-datepicker.min.css';

import { setDocumentLanguage } from "ui/document-language";
import initStore from "state/store";
import { dispatch } from "state/store-sagas";
import { boot } from "state/navigation/actions";
import { OverlaysManager } from "ui/overlays/overlays";
import App from "ui/App";
import * as serviceWorker from "sw/ServiceWorkerFrontend";

window.overlays = new OverlaysManager();
window.Android?.setSwipeRefreshEnabled(false);
initStore();
dispatch(boot());

const bootstrapReady = setDocumentLanguage();
const rootElement = document.getElementById("app-root");
if (rootElement != null) {
    // The effective language can change as settings load during startup.
    void bootstrapReady.then(() => setDocumentLanguage()).then(() => {
        createRoot(rootElement).render(
            <Provider store={window.store}>
                <StrictMode>
                    <App/>
                </StrictMode>
            </Provider>
        );
    });
}

serviceWorker.register();
