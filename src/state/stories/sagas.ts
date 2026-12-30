import i18n from 'i18next';

import { Node, SettingInfo } from "api";
import { SHERIFF_GOOGLE_PLAY_TIMELINE } from "sheriffs";
import { dispatch, select } from "state/store-sagas";
import { homeIntroduced } from "state/init-barriers";
import { WithContext } from "state/action-types";
import { errorThrown } from "state/error/actions";
import {
    ReminderAvatarUpdateAction,
    ReminderEmailUpdateAction,
    ReminderFullNameUpdateAction,
    ReminderSheriffAllowAction,
    StoryDeleteAction,
    storyDeleted,
    StoryOperationsUpdateAction,
    StoryPinningUpdateAction,
    StoryReadingUpdateAction,
    StoryRemindersUpdateAction,
    storyRemindersUpdated,
    StorySatisfyAction,
    StoryTypeBlockAction,
    storyUpdated,
    StoryViewingUpdateAction
} from "state/stories/actions";
import { saga } from "state/saga";
import { profileSet } from "state/profile/actions";
import { settingsUpdate } from "state/settings/actions";
import { getSettingNode } from "state/settings/selectors";
import { flashBox } from "state/flashbox/actions";
import { isSavedFeed } from "state/feeds/saved-feeds";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";
import { deserializeSheriffs, serializeSheriffs } from "util/sheriff";

export default [
    saga("STORY_PINNING_UPDATE", null, storyPinningUpdateSaga),
    saga("STORY_REMINDERS_UPDATE", payload => payload.id, storyRemindersUpdateSaga),
    saga("STORY_OPERATIONS_UPDATE", payload => payload.id, storyOperationsUpdateSaga),
    saga("STORY_VIEWING_UPDATE", null, storyViewingUpdateSaga),
    saga("STORY_READING_UPDATE", null, storyReadingUpdateSaga),
    saga("STORY_SATISFY", null, storySatisfySaga),
    saga("STORY_DELETE", null, storyDeleteSaga),
    saga("STORY_TYPE_BLOCK", null, storyTypeBlockSaga),
    saga("REMINDER_FULL_NAME_UPDATE", null, reminderFullNameUpdateSaga),
    saga("REMINDER_AVATAR_UPDATE", null, reminderAvatarUpdateSaga),
    saga("REMINDER_EMAIL_UPDATE", null, reminderEmailUpdateSaga),
    saga("REMINDER_SHERIFF_ALLOW", null, reminderSheriffAllowSaga),
];

async function storyPinningUpdateSaga(action: WithContext<StoryPinningUpdateAction>): Promise<void> {
    const {id, pinned} = action.payload;
    try {
        const story = await Node.updateStory(action, REL_CURRENT, id, {pinned});
        dispatch(storyUpdated(REL_CURRENT, story).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function storyRemindersUpdateSaga(action: WithContext<StoryRemindersUpdateAction>): Promise<void> {
    const {id, enableReminders} = action.payload;
    try {
        await Node.updateStoryReadLaterSettings(action, REL_HOME, id, {enableReminders});
        dispatch(storyRemindersUpdated(action.payload).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function storyOperationsUpdateSaga(action: WithContext<StoryOperationsUpdateAction>): Promise<void> {
    const {id, nodeName, operations} = action.payload;
    try {
        const story = await Node.updateStory(action, nodeName, id, {operations});
        dispatch(storyUpdated(nodeName, story).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function storyViewingUpdateSaga(action: WithContext<StoryViewingUpdateAction>): Promise<void> {
    await homeIntroduced();
    const {nodeName, id, viewed} = action.payload;
    try {
        const story = await Node.updateStory(action, nodeName, id, {viewed});
        dispatch(storyUpdated(nodeName, story).causedBy(action));
    } catch {
        // ignore, not important
    }
}

async function storyReadingUpdateSaga(action: WithContext<StoryReadingUpdateAction>): Promise<void> {
    await homeIntroduced();
    const {nodeName, id, read} = action.payload;
    try {
        const story = await Node.updateStory(action, nodeName, id, {read});
        dispatch(storyUpdated(nodeName, story).causedBy(action));
    } catch {
        // ignore, not important
    }
}

async function storySatisfySaga(action: WithContext<StorySatisfyAction>): Promise<void> {
    const {nodeName, id} = action.payload;
    try {
        const story = await Node.updateStory(action, nodeName, id, {satisfied: true});
        dispatch(storyUpdated(nodeName, story).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function storyDeleteSaga(action: WithContext<StoryDeleteAction>): Promise<void> {
    const {nodeName, story, feedName, postingId} = action.payload;
    try {
        await Node.deleteStory(action, nodeName, story.id);
        dispatch(storyDeleted(nodeName, story, feedName, postingId).causedBy(action));
        if (isSavedFeed(feedName)) {
            dispatch(flashBox(i18n.t(`removed-from-${feedName}`)).causedBy(action));
        }
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function storyTypeBlockSaga(action: WithContext<StoryTypeBlockAction>): Promise<void> {
    const {nodeName, storyType} = action.payload;
    try {
        await Node.blockInstant(action, nodeName, {storyType});
        dispatch(
            flashBox(i18n.t("story-type-turned-off", {type: i18n.t("story-type-plural." + storyType)})).causedBy(action)
        );
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function reminderFullNameUpdateSaga(action: WithContext<ReminderFullNameUpdateAction>): Promise<void> {
    const {fullName} = action.payload;
    try {
        const profile = await Node.updateProfile(action, REL_HOME, {fullName});
        dispatch(flashBox(i18n.t("full-name-set")).causedBy(action));
        dispatch(profileSet(profile).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function reminderAvatarUpdateSaga(action: WithContext<ReminderAvatarUpdateAction>): Promise<void> {
    const {avatarId} = action.payload;
    try {
        const profile = await Node.updateProfile(action, REL_HOME, {avatarId});
        dispatch(flashBox(i18n.t("avatar-set")).causedBy(action));
        dispatch(profileSet(profile).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function reminderEmailUpdateSaga(action: WithContext<ReminderEmailUpdateAction>): Promise<void> {
    const {email} = action.payload;
    try {
        const profile = await Node.updateProfile(action, REL_HOME, {email});
        dispatch(flashBox(i18n.t("email-set")).causedBy(action));
        dispatch(profileSet(profile).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

function reminderSheriffAllowSaga(action: WithContext<ReminderSheriffAllowAction>): void {
    const sheriffs = select(state => deserializeSheriffs(getSettingNode(state, "sheriffs.timeline") as string));
    const updates: SettingInfo[] = [
        {name: "sheriffs.timeline", value: serializeSheriffs(sheriffs.concat(SHERIFF_GOOGLE_PLAY_TIMELINE))},
    ];
    dispatch(settingsUpdate(updates).causedBy(action));
    dispatch(flashBox(i18n.t("access-google-play-sheriff-granted")).causedBy(action));
}
