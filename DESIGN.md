# Design note

**Allocation.**

Pick the node with the most free slots in the requested region. A scan is simple to follow, and the first node registered wins a tie. This can favor larger nodes. A new call gets a `503` if the region has no free slots.

**Affinity.**

Assume active call IDs are unique across regions. A retry returns the same node and reuses the reservation, even if the requested region changes. Ending the call frees the slot. A repeated delete still returns `204`.

**Capacity.**

Each node reports all its running calls. Some are already tracked by the service, so I take the higher count when a report arrives. Repeated reports update the same node entry. Allocating or ending a call adjusts the estimate between reports.

**State.**

One Node.js process checks capacity and reserves the slot in one synchronous step, so two requests cannot take the same last slot. Two replicas would each keep their own slot counts. Kubernetes runs one replica with a `Recreate` rollout so the old pod stops before its replacement starts. A restart clears registrations and affinity, and a rollout can briefly interrupt service. A ClusterIP Service keeps traffic internal, and Kubernetes uses `/healthz` to check readiness.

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

In a local test, a node had three slots and two calls started outside the service. The service reserved the third slot. When the node repeated its count of two before that call started, the service accepted a fourth.

I’d have node reports identify which reservations have started, so the service can count pending reservations separately. I’d also stop assigning new calls to nodes that miss their reports.

## Verification and tools

The local run passed 33 HTTP and restart checks, including 12 requests competing for one slot. The Kubernetes manifests were checked offline. ChatGPT helped draft the code.
