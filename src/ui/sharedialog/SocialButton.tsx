import React from 'react';
import { useSelector } from 'react-redux';
import {
    BlueskyIcon,
    BlueskyShareButton,
    EmailIcon,
    EmailShareButton,
    FacebookIcon,
    FacebookShareButton,
    GabIcon,
    GabShareButton,
    LinkedinIcon,
    LinkedinShareButton,
    LivejournalIcon,
    LivejournalShareButton,
    RedditIcon,
    RedditShareButton,
    TelegramIcon,
    TelegramShareButton,
    ThreadsIcon,
    ThreadsShareButton,
    ViberIcon,
    ViberShareButton,
    VKIcon,
    VKShareButton,
    WhatsappIcon,
    WhatsappShareButton,
    XIcon,
    XShareButton
} from 'react-share';

import { CLIENT_SETTINGS_PREFIX } from "api";
import { settingsUpdate } from "state/settings/actions";
import { closeShareDialog } from "state/sharedialog/actions";
import { useDispatcher } from "ui/hook";
import { getSocialButtonUsage, SocialButtonType } from "ui/sharedialog/social-buttons";

const ICON_SIZE = 40;

interface Props {
    type: SocialButtonType;
    url: string;
    title?: string;
}

export default function SocialButton({type, url, title}: Props) {
    const usage = useSelector(getSocialButtonUsage);
    const dispatch = useDispatcher();

    const onClick = () => {
        dispatch(closeShareDialog());
        const data = {...usage, [type]: (usage[type] ?? 0) + 1};
        dispatch(settingsUpdate([{
            name: CLIENT_SETTINGS_PREFIX + "share.social-buttons.usage",
            value: JSON.stringify(data)
        }]));
    };

    const buttonProps = {url, beforeOnClick: onClick, openInNewTab: true};
    switch (type) {
        case "bluesky":
            return (
                <BlueskyShareButton {...buttonProps} text={title}>
                    <BlueskyIcon size={ICON_SIZE}/>
                </BlueskyShareButton>
            );
        case "email":
            return (
                <EmailShareButton {...buttonProps} subject={title}>
                    <EmailIcon size={ICON_SIZE}/>
                </EmailShareButton>
            );
        case "facebook":
            return (
                <FacebookShareButton {...buttonProps}>
                    <FacebookIcon size={ICON_SIZE}/>
                </FacebookShareButton>
            );
        case "gab":
            return (
                <GabShareButton {...buttonProps} text={title}>
                    <GabIcon size={ICON_SIZE}/>
                </GabShareButton>
            );
        case "linkedin":
            return (
                <LinkedinShareButton {...buttonProps}>
                    <LinkedinIcon size={ICON_SIZE}/>
                </LinkedinShareButton>
            );
        case "livejournal":
            return (
                <LivejournalShareButton {...buttonProps} shareTitle={title} description={url}>
                    <LivejournalIcon size={ICON_SIZE}/>
                </LivejournalShareButton>
            );
        case "reddit":
            return (
                <RedditShareButton {...buttonProps} shareTitle={title}>
                    <RedditIcon size={ICON_SIZE}/>
                </RedditShareButton>
            );
        case "telegram":
            return (
                <TelegramShareButton {...buttonProps} text={title}>
                    <TelegramIcon size={ICON_SIZE}/>
                </TelegramShareButton>
            );
        case "threads":
            return (
                <ThreadsShareButton {...buttonProps} text={title}>
                    <ThreadsIcon size={ICON_SIZE}/>
                </ThreadsShareButton>
            );
        case "x":
            return (
                <XShareButton {...buttonProps} text={title}>
                    <XIcon size={ICON_SIZE}/>
                </XShareButton>
            );
        case "viber":
            return (
                <ViberShareButton {...buttonProps} message={title}>
                    <ViberIcon size={ICON_SIZE}/>
                </ViberShareButton>
            );
        case "vk":
            return (
                <VKShareButton {...buttonProps} shareTitle={title}>
                    <VKIcon size={ICON_SIZE}/>
                </VKShareButton>
            );
        case "whatsapp":
            return (
                <WhatsappShareButton {...buttonProps} message={title}>
                    <WhatsappIcon size={ICON_SIZE}/>
                </WhatsappShareButton>
            );
        default:
            return null;
    }
}
