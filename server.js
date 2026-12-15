const { createServer } = require("node:http");

const nodes = new Map();
const calls = new Map();

function registerNode(id, region, capacity, currentCalls) {
  let activeCalls = 0;
  for (const nodeId of calls.values()) {
    if (nodeId === id) {
      activeCalls++;
    }
  }

  nodes.set(id, {
    id,
    region,
    capacity,
    currentCalls: Math.max(currentCalls, activeCalls),
  });
}

function allocateCall(callId, region) {
  const existingNodeId = calls.get(callId);
  if (existingNodeId !== undefined) {
    return existingNodeId;
  }

  let selectedNode;
  let mostFreeSlots = 0;
  for (const node of nodes.values()) {
    if (node.region !== region) {
      continue;
    }

    const freeSlots = node.capacity - node.currentCalls;
    if (freeSlots > mostFreeSlots) {
      selectedNode = node;
      mostFreeSlots = freeSlots;
    }
  }

  if (selectedNode === undefined) {
    return null;
  }

  selectedNode.currentCalls++;
  calls.set(callId, selectedNode.id);
  return selectedNode.id;
}

function endCall(callId) {
  const nodeId = calls.get(callId);
  if (nodeId !== undefined) {
    nodes.get(nodeId).currentCalls--;
    calls.delete(callId);
  }
}

async function readJson(request) {
  try {
    request.setEncoding("utf8");
    let body = "";
    for await (const chunk of request) {
      body += chunk;
    }
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

const server = createServer(async (request, response) => {
  const path = request.url.split("?")[0];

  if (request.method === "GET" && path === "/healthz") {
    return sendJson(response, 200, { status: "ok" });
  }

  if (request.method === "POST" && path === "/nodes") {
    const node = await readJson(request);
    if (
      !isNonEmptyString(node?.id) ||
      !isNonEmptyString(node.region) ||
      !Number.isSafeInteger(node.capacity) ||
      node.capacity < 0 ||
      !Number.isSafeInteger(node.currentCalls) ||
      node.currentCalls < 0
    ) {
      return sendJson(response, 400, {
        error: "Expected id, region, capacity and currentCalls",
      });
    }

    registerNode(node.id, node.region, node.capacity, node.currentCalls);
    response.writeHead(204);
    return response.end();
  }

  if (request.method === "POST" && path === "/calls") {
    const call = await readJson(request);
    if (!isNonEmptyString(call?.callId) || !isNonEmptyString(call.region)) {
      return sendJson(response, 400, { error: "Expected callId and region" });
    }

    const nodeId = allocateCall(call.callId, call.region);
    if (nodeId === null) {
      return sendJson(response, 503, { error: "No available node in this region" });
    }

    return sendJson(response, 200, { nodeId });
  }

  if (request.method === "DELETE" && path.startsWith("/calls/")) {
    const encodedCallId = path.slice("/calls/".length);
    if (!encodedCallId || encodedCallId.includes("/")) {
      return sendJson(response, 404, { error: "Route not found" });
    }

    let callId;
    try {
      callId = decodeURIComponent(encodedCallId);
    } catch {
      return sendJson(response, 400, { error: "Invalid callId encoding" });
    }

    endCall(callId);
    response.writeHead(204);
    return response.end();
  }

  return sendJson(response, 404, { error: "Route not found" });
});

server.listen(8080, "0.0.0.0", () => {
  console.log("Call Allocation Service listening on port 8080");
});

process.on("SIGTERM", () => server.close());
