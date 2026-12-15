/// <reference types="node" />

declare const BUILD_NUMBER: string;

declare module "*.jpg" {
    const src: string;
    export default src;
}

declare module "*.isvg" {
    import type { FunctionComponent, SVGProps } from 'react';

    export const ReactComponent: FunctionComponent<SVGProps<SVGSVGElement> & {title?: string}>;
}

declare module "*.css" {}

declare module "*.scss?ltr" {
    const href: string;
    export default href;
}

declare module "*.scss?rtl" {
    const href: string;
    export default href;
}

interface Window {
    Android?: import("api/android/types").AndroidJsInterface;
    loadedAvatars?: Map<string, string>;
    overlays: import("ui/overlays/overlays").OverlaysManager;
    store: import('redux').Store<import("state/state").ClientState, import("state/action").ClientAction>;
    middleware: import("state/store-middleware").StoreMiddleware;
}
