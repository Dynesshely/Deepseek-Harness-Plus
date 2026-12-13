/**
 * Host half of the dsh-plugin-dragable bundle.
 *
 * The behavior lives entirely in the browser half (`client.js`, declared through
 * `dsh.client` in `package.json`): it turns file and folder elements the Harness
 * already renders into drag sources. This entry only has to exist and stay inert,
 * so the bundle owns a row in the plugin list without adding a Host service.
 */
export function apply() {}
