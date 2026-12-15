# Design note

**Allocation.**

Pick the node with the maximum number of free slots in the requested region. You just need to make one pass through the list, and the first node you see wins ties. This can help larger nodes. return 503 if region has no free slots

**Affinity.**
Assuming the call ID active is unique across regions. If a retry requests a different region, it retains its reservation and gets the same node. Hang up to free up the slot. 204 still on repeat delete returns.

**Capacity.**

It reports how many calls a node is running. There is a report that updates the entry of that node id. The service already counts some of those calls, so I just take the higher of the two counts. Allocation adds one to the estimate between reports and ending a call decreases the estimate by one.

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

In a local test a three slot node was already running two calls initiated outside this service. Again, the node reported two running calls before the new call started after the service reserved the last slot. That made the slot look free, so the service took a fourth call.

I would ask nodes to report IDs of reservations they started. That way the service can keep a separate count of pending reservations. I would also stop forwarding new calls to nodes that miss their reports.

## Verification and tools

The local run passed 33 HTTP and restart checks, including 12 requests competing for one slot. The Kubernetes manifests were checked offline. ChatGPT helped draft the code.

## Tools

Primary JS Helper: Codex, it is not my forte so had to leverage it

For the rest of actual design and k8s components were built on my own
