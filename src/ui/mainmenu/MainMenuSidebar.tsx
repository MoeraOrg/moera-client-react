import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import cx from 'classnames';

import { ClientState } from "state/state";
import { isAtHomeNode } from "state/node/selectors";
import { getHomeOwnerAvatar, getHomeOwnerFullName, getHomeOwnerName } from "state/home/selectors";
import {
    isAtFavoritesPage,
    isAtNewsPage,
    isAtReadLaterPage,
    isAtSettingsPage,
    isInExplorePages,
    isInProfilePages
} from "state/navigation/selectors";
import { Avatar, OnlyDesktop } from "ui/control";
import { Icon, MaterialSymbol, msExplore, msFavorite, msPublic, msSchedule, msSettings } from "ui/material-symbols";
import Jump from "ui/navigation/Jump";
import NewsCounter from "ui/mainmenu/NewsCounter";
import { getFeedTitle, useHomeNews } from "ui/feed/feeds";
import { REL_HOME, REL_SEARCH, RelNodeName } from "util/rel-node-name";
import { formatFullName } from "util/names";
import "./MainMenuSidebar.css";

type MainMenuSidebarItem = "news" | "explore" | "favorites" | "read-later" | "settings";

interface MenuItem {
    value: MainMenuSidebarItem;
    icon: MaterialSymbol;
    title: string;
    nodeName: RelNodeName | string;
    href: string;
    active: boolean;
    divider?: never;
    visible: boolean;
}

interface MenuDivider {
    divider: true;
    visible: boolean;
}

export default function MainMenuSidebar() {
    const ownerName = useSelector(getHomeOwnerName);
    const ownerFullName = useSelector(getHomeOwnerFullName);
    const avatar = useSelector(getHomeOwnerAvatar);
    const inHomeProfile = useSelector((state: ClientState) => isAtHomeNode(state) && isInProfilePages(state));
    const atNews = useSelector(isAtNewsPage);
    const atFavorites = useSelector(isAtFavoritesPage);
    const atReadLater = useSelector(isAtReadLaterPage);
    const newsHref = useHomeNews();
    const inExplore = useSelector(isInExplorePages);
    const atSettings = useSelector(isAtSettingsPage);
    const {t} = useTranslation();

    const MENU_TABS = useMemo<(MenuItem | MenuDivider)[]>(() => [
        {
            value: "news",
            icon: msPublic,
            title: getFeedTitle("news", t),
            nodeName: REL_HOME,
            href: newsHref,
            active: atNews,
            visible: !!ownerName
        },
        {
            value: "explore",
            icon: msExplore,
            title: t("explore"),
            nodeName: ownerName ? REL_HOME : REL_SEARCH,
            href: ownerName ? "/explore" : "/explore/people",
            active: inExplore,
            visible: true
        },
        {
            value: "settings",
            icon: msSettings,
            title: t("settings"),
            nodeName: REL_HOME,
            href: "/settings",
            active: atSettings,
            visible: !!ownerName
        },
        {
            divider: true,
            visible: !!ownerName
        },
        {
            value: "favorites",
            icon: msFavorite,
            title: getFeedTitle("favorites", t),
            nodeName: REL_HOME,
            href: "/favorites",
            active: atFavorites,
            visible: !!ownerName
        },
        {
            value: "read-later",
            icon: msSchedule,
            title: getFeedTitle("read-later", t),
            nodeName: REL_HOME,
            href: "/read-later",
            active: atReadLater,
            visible: !!ownerName
        },
    ], [atFavorites, atNews, atReadLater, atSettings, inExplore, newsHref, ownerName, t]);

    return (
        <OnlyDesktop>
            <nav id="main-menu-sidebar">
                <ul className="nav nav-pills flex-column">
                    {ownerName && !inHomeProfile &&
                        <>
                            <li className="nav-item">
                                <Jump className="nav-link" nodeName={REL_HOME} href="/">
                                    <Avatar className="icon" avatar={avatar} ownerName={ownerName} size={24}
                                            nodeName={REL_HOME}/>
                                    {formatFullName(ownerName, ownerFullName)}
                                </Jump>
                            </li>
                            <hr/>
                        </>
                    }
                    {MENU_TABS.filter(({visible}) => visible).map((item, index) => (
                        !item.divider ?
                            <li className="nav-item" key={index}>
                                <Jump
                                    className={cx("nav-link", {"active": item.active})}
                                    nodeName={item.nodeName}
                                    href={item.href}
                                >
                                    <Icon className="icon" icon={item.icon} size={24}/>
                                    {item.title}
                                    {item.value === "news" && <NewsCounter/>}
                                </Jump>
                            </li>
                        :
                            <hr key={index}/>
                    ))}
                </ul>
            </nav>
        </OnlyDesktop>
    );
}
