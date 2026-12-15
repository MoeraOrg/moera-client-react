/* eslint-disable no-restricted-globals */

import { BroadcastUpdatePlugin } from 'workbox-broadcast-update';
import { clientsClaim, type RouteHandler, type RouteMatchCallback } from 'workbox-core';
import { registerRoute } from 'workbox-routing';
import { StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

import { UseCacheKeyPlugin } from "sw/workbox-plugins";
import { urlWithoutParameters } from "util/url";

console.log(`Started service worker revision ${BUILD_NUMBER}`);

clientsClaim();

// Let the browser stream video and negotiate byte ranges directly with the server.
function registerCacheRoute(match: RouteMatchCallback, handler: RouteHandler): void {
    registerRoute(
        options =>
            options.request.destination !== "video"
            && !options.request.headers.has("range")
            && match(options),
        handler
    );
}

registerCacheRoute(
    ({request, url}) =>
        request.mode === "navigate"
        && (
            !url.pathname
            || url.pathname === "/"
            || url.pathname.startsWith("/@")
        ),
    new StaleWhileRevalidate({
        cacheName: "client",
        plugins: [
            new BroadcastUpdatePlugin(),
            new UseCacheKeyPlugin("/")
        ]
    })
);

registerCacheRoute(
    ({url}) => url.origin === self.location.origin && url.pathname.startsWith("/static/"),
    new StaleWhileRevalidate({
        cacheName: "client",
        plugins: [
            new ExpirationPlugin({maxEntries: 248})
        ]
    })
);

registerCacheRoute(
    ({url}) => url.origin === "https://cdnjs.cloudflare.com" && url.pathname.endsWith(".svg"),
    new StaleWhileRevalidate({
        cacheName: "twemoji",
        plugins: [
            new ExpirationPlugin({maxEntries: 64})
        ]
    })
);

registerCacheRoute(
    ({url}) => url.pathname.includes("/moera/media/public/"),
    new StaleWhileRevalidate({
        cacheName: "media-public",
        plugins: [
            new ExpirationPlugin({maxEntries: 64}),
            new UseCacheKeyPlugin(url => {
                const pos = url.lastIndexOf("/");
                return pos > 0 ? url.substring(pos + 1) : url;
            })
        ]
    })
);

registerCacheRoute(
    ({url}) => url.pathname.includes("/moera/media/private/"),
    new StaleWhileRevalidate({
        cacheName: "media-private",
        plugins: [
            new ExpirationPlugin({maxEntries: 64, maxAgeSeconds: 3 * 60 * 60}),
            new UseCacheKeyPlugin(url => urlWithoutParameters(url, ["auth"]))
        ]
    })
);
