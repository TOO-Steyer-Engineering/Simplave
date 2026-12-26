"use strict";

const { finishRun } = require("./lib/transport");

/**
 * Simplave-Status-Node: schließt den vom Trigger gestarteten Lauf ab.
 *
 * - mode "success": meldet den Lauf als erfolgreich.
 * - mode "error":   meldet den Lauf als fehlgeschlagen — für die Verdrahtung
 *   hinter einem Catch-Node (msg.error.message wird übernommen).
 * - mode "auto":    error, wenn msg.error vorhanden ist, sonst success.
 */
module.exports = function (RED) {
  function EasyErpStatusNode(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const mode = config.mode || "auto";

    node.on("input", async (msg, send, done) => {
      const runId = msg && msg._easyerpRunId;
      const hasError = Boolean(msg && msg.error);
      const status = mode === "auto" ? (hasError ? "error" : "success") : mode;
      const errorMessage =
        status === "error"
          ? (msg && msg.error && msg.error.message) || "Workflow failed"
          : undefined;

      if (runId) {
        await finishRun(runId, status, errorMessage);
        node.status({
          fill: status === "error" ? "red" : "green",
          shape: "dot",
          text: status,
        });
      } else {
        node.status({ fill: "grey", shape: "ring", text: "no run id" });
      }
      send(msg);
      done();
    });
  }

  RED.nodes.registerType("easyerp-status", EasyErpStatusNode);
};
