import { actionWithoutPayload, ActionWithoutPayload, actionWithPayload, ActionWithPayload } from "state/action-types";
import { StoryInfo, StoryOperations, StoryType } from "api";
import { MinimalStoryInfo } from "ui/types";
import { RelNodeName } from "util/rel-node-name";

export type StoryPinningUpdateAction = ActionWithPayload<"STORY_PINNING_UPDATE", {
    id: string;
    pinned: boolean;
}>;
export const storyPinningUpdate = (id: string, pinned: boolean): StoryPinningUpdateAction =>
    actionWithPayload("STORY_PINNING_UPDATE", {id, pinned});

interface StoryRemindersPayload {
    id: string;
    postingId: string;
    enableReminders: boolean;
}

export type StoryRemindersUpdateAction = ActionWithPayload<"STORY_REMINDERS_UPDATE", StoryRemindersPayload>;
export const storyRemindersUpdate = (
    id: string, postingId: string, enableReminders: boolean
): StoryRemindersUpdateAction =>
    actionWithPayload("STORY_REMINDERS_UPDATE", {id, postingId, enableReminders});

export type StoryRemindersUpdatedAction = ActionWithPayload<"STORY_REMINDERS_UPDATED", StoryRemindersPayload>;
export const storyRemindersUpdated = (payload: StoryRemindersPayload): StoryRemindersUpdatedAction =>
    actionWithPayload("STORY_REMINDERS_UPDATED", payload);

export type StoryOperationsUpdateAction = ActionWithPayload<"STORY_OPERATIONS_UPDATE", {
    id: string;
    nodeName: RelNodeName | string;
    operations: StoryOperations;
}>;
export const storyOperationsUpdate = (
    id: string, nodeName: RelNodeName | string, operations: StoryOperations
): StoryOperationsUpdateAction =>
    actionWithPayload("STORY_OPERATIONS_UPDATE", {id, nodeName, operations});

export type StoryViewingUpdateAction = ActionWithPayload<"STORY_VIEWING_UPDATE", {
    nodeName: RelNodeName | string;
    feedName: string;
    id: string;
    viewed: boolean;
}>;
export const storyViewingUpdate = (
    nodeName: RelNodeName | string, feedName: string, id: string, viewed: boolean
): StoryViewingUpdateAction =>
    actionWithPayload("STORY_VIEWING_UPDATE", {nodeName, feedName, id, viewed});

export type StoryReadingUpdateAction = ActionWithPayload<"STORY_READING_UPDATE", {
    nodeName: RelNodeName | string;
    feedName: string;
    id: string;
    read: boolean;
}>;
export const storyReadingUpdate = (
    nodeName: RelNodeName | string, feedName: string, id: string, read: boolean
): StoryReadingUpdateAction =>
    actionWithPayload("STORY_READING_UPDATE", {nodeName, feedName, id, read});

export type StorySatisfyAction = ActionWithPayload<"STORY_SATISFY", {
    nodeName: RelNodeName | string;
    feedName: string;
    id: string;
}>;
export const storySatisfy = (nodeName: RelNodeName | string, feedName: string, id: string): StorySatisfyAction =>
    actionWithPayload("STORY_SATISFY", {nodeName, feedName, id});

export type StoryAddedAction = ActionWithPayload<"STORY_ADDED", {
    nodeName: RelNodeName | string;
    story: StoryInfo;
}>;
export const storyAdded = (nodeName: RelNodeName | string, story: StoryInfo): StoryAddedAction =>
    actionWithPayload("STORY_ADDED", {nodeName, story});

export type StoryDeleteAction = ActionWithPayload<"STORY_DELETE", {
    nodeName: RelNodeName | string;
    story: MinimalStoryInfo;
    feedName: string;
    postingId: string | null;
}>;
export const storyDelete = (
    nodeName: RelNodeName | string, story: MinimalStoryInfo, feedName: string, postingId: string | null
): StoryDeleteAction =>
    actionWithPayload("STORY_DELETE", {nodeName, story, feedName, postingId});

export type StoryDeletedAction = ActionWithPayload<"STORY_DELETED", {
    nodeName: RelNodeName | string;
    story: MinimalStoryInfo;
    feedName: string;
    postingId: string | null;
}>;
export const storyDeleted = (
    nodeName: RelNodeName | string, story: MinimalStoryInfo, feedName: string, postingId: string | null
): StoryDeletedAction =>
    actionWithPayload("STORY_DELETED", {nodeName, story, feedName, postingId});

export type StoryUpdatedAction = ActionWithPayload<"STORY_UPDATED", {
    nodeName: RelNodeName | string;
    story: StoryInfo;
}>;
export const storyUpdated = (nodeName: RelNodeName | string, story: StoryInfo): StoryUpdatedAction =>
    actionWithPayload("STORY_UPDATED", {nodeName, story});

export type StoryTypeBlockAction = ActionWithPayload<"STORY_TYPE_BLOCK", {
    nodeName: RelNodeName | string;
    storyType: StoryType;
}>;
export const storyTypeBlock = (nodeName: RelNodeName | string, storyType: StoryType): StoryTypeBlockAction =>
    actionWithPayload("STORY_TYPE_BLOCK", {nodeName, storyType});

export type ReminderFullNameUpdateAction = ActionWithPayload<"REMINDER_FULL_NAME_UPDATE", {
    fullName: string;
}>;
export const reminderFullNameUpdate = (fullName: string): ReminderFullNameUpdateAction =>
    actionWithPayload("REMINDER_FULL_NAME_UPDATE", {fullName});

export type ReminderAvatarUpdateAction = ActionWithPayload<"REMINDER_AVATAR_UPDATE", {
    avatarId: string;
}>;
export const reminderAvatarUpdate = (avatarId: string): ReminderAvatarUpdateAction =>
    actionWithPayload("REMINDER_AVATAR_UPDATE", {avatarId});

export type ReminderEmailUpdateAction = ActionWithPayload<"REMINDER_EMAIL_UPDATE", {
    email: string;
}>;
export const reminderEmailUpdate = (email: string): ReminderEmailUpdateAction =>
    actionWithPayload("REMINDER_EMAIL_UPDATE", {email});

export type ReminderSheriffAllowAction = ActionWithoutPayload<"REMINDER_SHERIFF_ALLOW">;
export const reminderSheriffAllow = (): ReminderSheriffAllowAction =>
    actionWithoutPayload("REMINDER_SHERIFF_ALLOW");

export type StoriesAnyAction =
    StoryPinningUpdateAction
    | StoryRemindersUpdateAction
    | StoryRemindersUpdatedAction
    | StoryOperationsUpdateAction
    | StoryViewingUpdateAction
    | StoryReadingUpdateAction
    | StorySatisfyAction
    | StoryAddedAction
    | StoryDeleteAction
    | StoryDeletedAction
    | StoryUpdatedAction
    | StoryTypeBlockAction
    | ReminderFullNameUpdateAction
    | ReminderAvatarUpdateAction
    | ReminderEmailUpdateAction
    | ReminderSheriffAllowAction;
