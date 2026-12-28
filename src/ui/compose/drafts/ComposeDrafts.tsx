import React from 'react';

import ComposeDraftSaver from "ui/compose/drafts/ComposeDraftSaver";
import ComposeResetButton from "ui/compose/drafts/ComposeResetButton";
import ComposeDraftSelector from "ui/compose/drafts/ComposeDraftSelector";
import "./ComposeDrafts.css";

interface Props extends React.ComponentProps<typeof ComposeDraftSaver> {
    ready: boolean;
}

const ComposeDrafts = ({ready, ...props}: Props) => (
    <div className="drafts">
        {ready && <ComposeDraftSaver {...props}/>}
        <ComposeResetButton/>
        <ComposeDraftSelector/>
    </div>
);

export default ComposeDrafts;
