"use strict";
// Use the artifact ID returned by GitHub's run API. This avoids a second,
// eventually-consistent artifact lookup in the Pages deployment action.
module.exports = async function publishPages({
  github,
  context,
  core,
  pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  const { owner, repo } = context.repo,
    artifactName = process.env.PAGES_ARTIFACT_NAME;
  let artifact;
  for (let attempt = 0; attempt < 8; attempt++) {
    const list = await github.paginate(
      github.rest.actions.listWorkflowRunArtifacts,
      { owner, repo, run_id: context.runId, per_page: 100 },
    );
    artifact = list.find((a) => a.name === artifactName && !a.expired);
    if (artifact) break;
    if (attempt < 7) await pause(4000);
  }
  if (!artifact)
    throw new Error(
      "The validated Pages artifact is not available for this run.",
    );
  core.info("Publishing validated artifact " + artifact.id + ".");
  const oidc = await core.getIDToken();
  core.setSecret(oidc);
  let deployment;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      deployment = (
        await github.request("POST /repos/{owner}/{repo}/pages/deployments", {
          owner,
          repo,
          artifact_id: artifact.id,
          pages_build_version: context.sha,
          oidc_token: oidc,
        })
      ).data;
      break;
    } catch (error) {
      if (attempt < 3 && [404, 409, 500, 502, 503].includes(error.status)) {
        await pause(5000);
        continue;
      }
      throw new Error(
        "GitHub Pages could not create the deployment (HTTP " +
          (error.status || "unknown") +
          ").",
      );
    }
  }
  if (!deployment?.id)
    throw new Error("GitHub Pages did not return a deployment ID.");
  core.setOutput("page_url", deployment.page_url || "");
  for (let attempt = 0; attempt < 60; attempt++) {
    const status = (
      await github.request(
        "GET /repos/{owner}/{repo}/pages/deployments/{deployment_id}",
        { owner, repo, deployment_id: deployment.id },
      )
    ).data.status;
    if (["deployment_finished", "succeed"].includes(status)) {
      core.info("Published " + deployment.page_url);
      return deployment;
    }
    if (
      ![
        "deployment_in_progress",
        "deployment_queued",
        "deployment_pending",
        "syncing_files",
        "queued",
        "pending",
        "in_progress",
      ].includes(status)
    )
      throw new Error("GitHub Pages deployment ended with " + status + ".");
    await pause(3000);
  }
  throw new Error(
    "GitHub Pages did not finish publishing within three minutes.",
  );
};
