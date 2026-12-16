"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  publish = require("../.github/scripts/publish-pages.cjs");
function fixture(statuses = ["deployment_in_progress", "deployment_finished"]) {
  const calls = [],
    outputs = {};
  let lists = 0;
  return {
    calls,
    outputs,
    context: {
      repo: { owner: "owner", repo: "repo" },
      runId: 42,
      sha: "tested-commit",
    },
    core: {
      info() {},
      getIDToken: async () => "test-token",
      setSecret() {},
      setOutput: (k, v) => (outputs[k] = v),
    },
    pause: async () => {},
    github: {
      rest: { actions: { listWorkflowRunArtifacts() {} } },
      paginate: async () => {
        lists++;
        return [
          { id: 12, name: "old-artifact", expired: false },
          { id: 24, name: "validated-artifact", expired: false },
        ];
      },
      request: async (route, data) => {
        calls.push({ route, data });
        return {
          data: route.startsWith("POST")
            ? { id: 7, page_url: "https://example.test/game/" }
            : { status: statuses.shift() || "deployment_finished" },
        };
      },
    },
  };
}
test("Pages deploy uses the exact validated run artifact ID and waits for a successful publication", async () => {
  process.env.PAGES_ARTIFACT_NAME = "validated-artifact";
  const f = fixture();
  await publish(f);
  assert.equal(f.calls[0].data.artifact_id, 24);
  assert.equal(f.calls[0].data.pages_build_version, "tested-commit");
  assert.equal(f.calls[0].data.oidc_token, "test-token");
  assert.equal(f.calls.filter((c) => c.route.startsWith("GET")).length, 2);
  assert.equal(f.outputs.page_url, "https://example.test/game/");
});
test("Pages deploy fails on missing or expired artifacts and on terminal deployment errors", async () => {
  process.env.PAGES_ARTIFACT_NAME = "missing";
  const missing = fixture();
  await assert.rejects(publish(missing), /not available/);
  assert.equal(missing.calls.length, 0);
  process.env.PAGES_ARTIFACT_NAME = "validated-artifact";
  const failed = fixture(["deployment_failed"]);
  await assert.rejects(publish(failed), /deployment_failed/);
});
test("Pages deployment retries an artifact propagation error without changing the tested artifact", async () => {
  process.env.PAGES_ARTIFACT_NAME = "validated-artifact";
  const f = fixture(),
    request = f.github.request;
  let posts = 0;
  f.github.request = async (route, data) => {
    if (route.startsWith("POST") && posts++ === 0)
      throw Object.assign(new Error("propagating"), { status: 404 });
    return request(route, data);
  };
  await publish(f);
  assert.equal(posts, 2);
  assert.equal(f.calls[0].data.artifact_id, 24);
});

test("Pages deployment accepts the live API succeed response", async () => {
  process.env.PAGES_ARTIFACT_NAME = "validated-artifact";
  const f = fixture(["queued", "in_progress", "succeed"]);
  await publish(f);
  assert.equal(f.calls.filter((c) => c.route.startsWith("GET")).length, 3);
  assert.equal(f.outputs.page_url, "https://example.test/game/");
});
