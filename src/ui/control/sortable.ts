import { KeyboardSensor, PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom';
import { DragEndEvent } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/react/sortable';

export const sortableSensors = [
    PointerSensor.configure({
        activationConstraints: [new PointerActivationConstraints.Distance({value: 10})]
    }),
    KeyboardSensor
];

export function getSortableReorder<T>(
    event: DragEndEvent,
    items: T[],
    getId: (item: T) => string | undefined
): [string, string] | undefined {
    const {source} = event.operation;
    if (event.canceled || !isSortable(source) || source.index === source.initialIndex) {
        return undefined;
    }

    // Optimistic sorting moves the source in the DOM, so its index gives the destination in the input list.
    const initialItem = items[source.initialIndex];
    const destination = items[source.index];
    const id = initialItem != null ? getId(initialItem) : undefined;
    const overId = destination != null ? getId(destination) : undefined;

    if (id === source.id && overId != null && id !== overId) {
        return [id, overId];
    }
    return undefined;
}
