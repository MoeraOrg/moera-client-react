import React from 'react';
import { useSelector } from 'react-redux';

import { PrincipalValue } from "api";
import { isComposeReady } from "state/compose/selectors";
import { Principal } from "ui/control";
import { PrincipalField } from "ui/control/field";

interface Props {
    viewPrincipal?: PrincipalValue;
}

const ComposeViewPrincipal = ({viewPrincipal}: Props) => {
    const ready = useSelector(isComposeReady);

    return (
        <div className="ms-2 mt-1">
            {viewPrincipal != null ?
                <Principal value={viewPrincipal} long/>
            :
                <PrincipalField name="viewPrincipal" values={["public", "signed", "subscribed", "friends", "private"]}
                                long setting="posting.visibility.default" disabled={!ready}/>
            }
        </div>
    );
}

export default ComposeViewPrincipal;
