export function register(): void {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
        return;
    }

    const startTimestamp = Date.now();
    navigator.serviceWorker.addEventListener("message", event => {
        if (
            event.data.meta === "workbox-broadcast-update"
            && event.data.payload.cacheName === "client"
            && Date.now() - startTimestamp < 5000
        ) {
            window.location.reload();
        }
    });

    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/service-worker.js").catch(error => {
            console.error("Error during service worker registration:", error);
        });
    });
}
