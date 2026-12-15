# Design note

**Allocation.** 
Pick the node with the most free slots in the requested region. The first node registered wins a tie. This can favor larger nodes. A new call gets a `503` if the region has no free slots.

**Affinity.** 
Assume active call IDs are unique across regions. A retry returns the same node, even if the requested region changes. Ending the call frees the slot. Repeating the delete is safe.

**Capacity.** 
Each node reports all its running calls. Some are already tracked by the service, so I take the higher count when a report arrives. Allocating or ending a call adjusts that estimate between reports.

**State.** 
One Node.js process checks capacity and reserves the slot in one synchronous step. Kubernetes runs one replica with a `Recreate` rollout. A restart clears the in-memory state.

## Call allocation flow

```mermaid
flowchart TD
    A["POST /calls"] --> B{"Valid call ID and region?"}
    B -->|No| C["Return 400"]
    B -->|Yes| D{"Existing assignment?"}
    D -->|Yes| E["Return 200 with saved node ID"]
    D -->|No| F["Find the node with the most free slots in the region"]
    F --> G{"Slot available?"}
    G -->|No| H["Return 503"]
    G -->|Yes| I["Reserve one slot and save the assignment"]
    I --> J["Return 200 with selected node ID"]
```

## What I’d do next

I’d stop giving new calls to nodes that miss their reports. I’d also test what happens when a report arrives after a slot is reserved but before the call starts.

## Tools

ChatGPT helped draft the code. A local HTTP smoke test covered allocation, retries, and slot release.
