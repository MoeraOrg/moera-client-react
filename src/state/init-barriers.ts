import { ClientState } from "state/state";
import { ClientActionType } from "state/action";
import { barrier, select } from "state/store-sagas";
import { isNodeIntroduced } from "state/node/selectors";
import { isConnectedToHome, isHomeIntroduced } from "state/home/selectors";
import {
    isSettingsClientValuesLoaded,
    isSettingsNodeLoaded,
    isSettingsNodeLoadFailed,
    isSettingsNodeLoading
} from "state/settings/selectors";

const INIT_ACTIONS: ClientActionType[] = ["HOME_READY", "SETTINGS_CLIENT_VALUES_LOADED", "NODE_READY"];
const NODE_SETTINGS_ACTIONS: ClientActionType[] = [
    "SETTINGS_NODE_META_LOADED",
    "SETTINGS_NODE_META_LOAD_FAILED",
    "SETTINGS_NODE_VALUES_LOADED",
    "SETTINGS_NODE_VALUES_LOAD_FAILED",
    "HOME_READY"
];

export async function homeIntroduced(): Promise<void> {
    if (!isHomeIntroduced(select())) {
        await barrier(INIT_ACTIONS, isHomeIntroduced);
    }
}

export async function nodeIntroduced(): Promise<void> {
    if (!isNodeIntroduced(select())) {
        await barrier(INIT_ACTIONS, isNodeIntroduced);
    }
}

export async function mutuallyIntroduced(): Promise<void> {
    await nodeIntroduced();
    await homeIntroduced();
}

export async function nodeSettingsLoaded(): Promise<boolean> {
    const success = (state: ClientState): boolean | null => {
        if (isSettingsNodeLoadFailed(state) || (isHomeIntroduced(state) && !isConnectedToHome(state))) {
            return false;
        }
        return !isSettingsNodeLoading(state) && isSettingsNodeLoaded(state) ? true : null;
    };

    const loaded = success(select());
    if (loaded != null) {
        return loaded;
    }

    await barrier(NODE_SETTINGS_ACTIONS, state => success(state) != null);

    return success(select()) === true;
}

export async function namingInitialized(): Promise<void> {
    const condition = (state: ClientState) =>
        isSettingsClientValuesLoaded(state) || (isHomeIntroduced(state) && !isConnectedToHome(state));
    if (!condition(select())) {
        await barrier(INIT_ACTIONS, condition);
    }
}
