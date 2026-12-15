import React from 'react';
import { createPlayer, Gesture, useHotkey } from '@videojs/react';
import { NeutralVideoSkin, Video, type VideoProps, videoFeatures } from '@videojs/react/video';
import '@videojs/react/video/neutral-skin.css';

// disablePictureInPicture alone leaves the skin's PiP button visible.
const {Player, usePlayer} = createPlayer({features: videoFeatures.filter(({name}) => name !== "pip")});

export interface VideoPlayerProps extends Omit<
    VideoProps, "className" | "disablePictureInPicture" | "playsInline" | "preload"
> {
    className?: string;
    ref?: React.Ref<HTMLVideoElement>;
}

export default function VideoJsPlayer({className, poster, ref, ...props}: VideoPlayerProps) {
    return (
        <Player poster={poster}>
            <NeutralVideoSkin className={className}>
                <Video
                    {...props}
                    disablePictureInPicture
                    playsInline
                    preload="metadata"
                    ref={ref}
                />
                <PlaybackShortcuts/>
            </NeutralVideoSkin>
        </Player>
    );
}

function PlaybackShortcuts() {
    const controlsVisible = usePlayer(state => state.controlsVisible);

    // Neutral still announces PiP on "i" when the feature is disabled.
    useHotkey({keys: "i", onActivate: () => {}});

    return (
        <Gesture
            type="tap"
            action="togglePaused"
            pointer="touch"
            region="center"
            disabled={!controlsVisible}
        />
    );
}
