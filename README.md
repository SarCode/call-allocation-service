# Call Allocation Service

## Run locally

From this directory, run with Node.js 24 or later. The service uses the Node.js standard library.

```sh
node server.js
```

## Run with Docker

```sh
docker build -t call-allocation-service:local .
docker run --rm -p 8080:8080 call-allocation-service:local
```

## Try the API

```sh
# Register a node. Send the same request with updated values to report its load.
curl -i -X POST http://localhost:8080/nodes \
  -H 'Content-Type: application/json' \
  -d '{"id":"node-eu-1","region":"eu-west","capacity":100,"currentCalls":20}'

# Allocate a call. Repeat this request to get the same node while the call is active.
curl -i -X POST http://localhost:8080/calls \
  -H 'Content-Type: application/json' \
  -d '{"callId":"abc123","region":"eu-west"}'

# End the call and free its slot.
curl -i -X DELETE http://localhost:8080/calls/abc123
```

| Endpoint | Response |
| --- | --- |
| `POST /nodes` | `204` when the report is accepted |
| `POST /calls` | `200` with `{"nodeId":"node-eu-1"}`, or `503` when the region has no available slot |
| `DELETE /calls/{callId}` | `204`, including when the call has already ended |
| `GET /healthz` | `200` with `{"status":"ok"}` |

Invalid request bodies return `400`. URL-encode the call ID when using it in the delete path.

## Run on a local Kubernetes cluster

Build the Docker image as shown above. With Docker, kind, and kubectl installed, run:

```sh
kind create cluster --name call-allocation
kind load docker-image call-allocation-service:local --name call-allocation
kubectl --context kind-call-allocation apply -f k8s/namespace.yaml
kubectl --context kind-call-allocation apply -f k8s/deployment.yaml -f k8s/service.yaml
kubectl --context kind-call-allocation -n call-allocation rollout status deployment/call-allocation-service --timeout=120s
kubectl --context kind-call-allocation -n call-allocation port-forward service/call-allocation-service 8080:8080
```

Stop any other local copy before port-forwarding. The API examples work through the forwarded port.

See [DESIGN.md](DESIGN.md) for the allocation and capacity decisions.
