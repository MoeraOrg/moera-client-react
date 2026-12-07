import { createContext, useContext } from 'react';

export interface LightboxWindowInterface {
    dir: "ltr" | "rtl";
    swipeOffsetX: number;
    resetWheelScroll(): void;
}

export const LightboxWindowContext = createContext<LightboxWindowInterface>({
    dir: "ltr",
    swipeOffsetX: 0,
    resetWheelScroll: () => {},
});

export const useLightboxWindow = (): LightboxWindowInterface => useContext(LightboxWindowContext);
