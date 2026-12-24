import i18n from 'i18next';

import { LocationInfo } from "location/LocationInfo";
import { ClientAction } from "state/action";
import { ClientState } from "state/state";
import { getNodeRootLocation } from "state/node/selectors";
import { getFeedAt } from "state/feeds/selectors";
import { goToReadLater } from "state/navigation/actions";
import { getFeedTitle } from "ui/feed/feeds";
import { REL_CURRENT } from "util/rel-node-name";

export function transform(srcInfo: LocationInfo, dstInfo: LocationInfo): ClientAction[] {
    const before = parseInt(dstInfo.parameters["before"] ?? "");
    return [goToReadLater(Number.isFinite(before) ? before : null)];
}

export function build(state: ClientState, info: LocationInfo): LocationInfo {
    info = info.sub("read-later");
    const at = getFeedAt(state, REL_CURRENT, "read-later");
    info = at < Number.MAX_SAFE_INTEGER ? info.withParameter("before", String(at)) : info;
    info = info.withCanonicalUrl(getNodeRootLocation(state) + info.toUrl()).noIndex();
    return info.withTitle(getFeedTitle("read-later", i18n.t));
}
