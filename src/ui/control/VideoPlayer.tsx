import React, { Suspense } from 'react';

import type { VideoPlayerProps } from "ui/control/VideoJsPlayer";

const VideoJsPlayer = React.lazy(() => import("ui/control/VideoJsPlayer"));

export function VideoPlayer(props: VideoPlayerProps) {
    const poster = props.poster
        ? (
            <img
                className={props.className}
                src={props.poster}
                alt=""
                style={{display: "block", inlineSize: "100%", objectFit: "contain"}}
            />
        )
        : null;

    return (
        <Suspense fallback={poster}>
            <VideoJsPlayer {...props}/>
        </Suspense>
    );
}
