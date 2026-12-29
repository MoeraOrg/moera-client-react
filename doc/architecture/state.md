# State and effects

[The store](../../src/state/store.ts) combines feature reducers into [ClientState](../../src/state/state.ts)
and registers triggers and sagas by action type. These are local implementations. React components select state
through React Redux. Sagas use [select, dispatch and barrier](../../src/state/store-sagas.ts) against the same
store on `window`.

## What dispatch does

1. `combinedReducer` passes each reducer a copy of the action with a [context](../../src/state/context.ts)
   captured from the state **before** the action. All branches see the same owner and home identities.
2. Once Redux has applied the change, the [middleware](../../src/state/store-middleware.ts) attaches a live
   `DynamicActionContext` to the action and resolves matching barriers. Its getters consult the latest state.
3. [Triggers](../../src/state/trigger.ts) run in registration order. Each matching filter reads the state
   at that point and synchronously dispatches a follow-up action with `causedBy`. A nested dispatch can
   change what later filters see. Guard against cycles with state predicates.
4. The [saga runner](../../src/state/saga.ts) starts the handler for the original action. Dispatch returns
   without awaiting the handler. A caller that needs the result must observe a completion signal or await
   a helper directly.

For example, `DETAILED_POSTING_LOADED` [triggers](../../src/state/detailedposting/triggers.ts) `POSTING_SET`,
which can in turn update the location and select the comments receiver. The new posting is already in the
cache when those filters run.

## Waiting and concurrency

A `barrier` resolves once on a **future** matching action whose condition passes, or with `null` on timeout.
It cannot replay a signal. Check for existing state first, and register before dispatching work that could
finish synchronously. [Initialization barriers](../../src/state/init-barriers.ts) illustrate how to wait for
readiness and recognize failure or disconnection. Use the appropriate [runtime](runtime.md) readiness check.

Several triggers can respond to a signal. The saga map holds only one handler per action type. Its key
controls which invocations can overlap.

- `null` allows concurrent calls.
- A constant such as `""` allows one running invocation of that action type.
- A function derives a key from payload and live context. For example,
  [`POSTING_LOAD`](../../src/state/postings/sagas.ts) uses the resolved node and posting ID.

A duplicate key skips only the saga. Reducers and triggers have already run. There is no queue or automatic
cancellation on navigation or `BOOT`. Capture the identity needed for the response before awaiting I/O.
The [node reducer](../../src/state/node/reducer.ts) ignores owner results for another root. The
[composer](content.md) uses a form identity because two edits on the same node can also race.

## Adding a workflow

Define matching action names, types and creators in the feature's `actions.ts`. Use the
[action helpers](../../src/state/action-types.ts) to construct objects and include the branch union in
[ClientAction](../../src/state/action.ts). Keep decisions in selectors, reducers, triggers and sagas.
Wire new branches and handlers into the store explicitly. If a branch holds a posting reference, register
its [cache collector](postings.md#retention-and-eviction) too.

Handle expected failures in the saga, including clearing loading state. The runner logs uncaught errors
and releases the key. It cannot infer a failure action. The [error saga](../../src/state/error/sagas.ts)
can trace causes and display unexpected errors, but filters ordinary API and connection failures.
Test the resulting state as well as the dispatched actions, including duplicate and late responses.
