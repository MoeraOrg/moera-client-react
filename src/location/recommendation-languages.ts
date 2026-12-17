import i18n from 'i18next';

import { ClientState } from "state/state";
import { ClientAction } from "state/action";
import { goToRecommendationLanguages } from "state/navigation/actions";
import { LocationInfo } from "location/LocationInfo";

export function transform(srcInfo: LocationInfo, dstInfo: LocationInfo): ClientAction[] {
    return srcInfo.directories[0] !== "recommendation-languages" ? [goToRecommendationLanguages()] : [];
}

export function build(state: ClientState, info: LocationInfo): LocationInfo {
    return info.sub("recommendation-languages").noIndex().withTitle(i18n.t("recommendation-languages-title"));
}
