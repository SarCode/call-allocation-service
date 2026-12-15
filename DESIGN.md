# Design note

**Allocation.** I pick the node with the most free slots in the requested region. If two nodes tie, I pick the one that registered first. This can favor larger nodes, which is fine for this exercise. A new call gets a `503` if every node in the region is full or the region has no nodes.

**Affinity.** A map stores each active call's node. A retry with the same call ID returns that node even if the requested region changes or the node is now full. Ending the call removes the mapping and releases one slot. Retrying termination is harmless.

**Capacity.** The node reports how many calls it’s running, and the service tracks the calls it has assigned. Some calls are in both counts, so I use the higher count when a report comes in. Allocations and terminations adjust the estimate between reports. Reports contain counts only, so a delayed report can make the estimate inaccurate when the node also handles other calls.

**Running the service.** In Node.js, I check capacity and reserve the slot in one synchronous step. There’s no `await` between those two operations. State lives in memory and is lost when the process restarts. A node that stops reporting remains registered and can still receive calls. Kubernetes uses a single replica with a `Recreate` rollout, an HTTP readiness check, and a ClusterIP Service.
