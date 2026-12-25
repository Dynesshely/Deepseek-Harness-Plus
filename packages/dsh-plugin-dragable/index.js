/**
 * Host half of the dsh-plugin-dragable bundle.
 *
 * The drag behavior lives entirely in the browser half (`client.js`, declared
 * through `dsh.client` in `package.json`): it turns file and folder elements the
 * Harness already renders into drag sources. This entry adds the one Host route
 * the browser cannot provide itself: copying a real file to the Windows
 * clipboard for the file context menu (see `copy-file.js`).
 */
export { apply, inject } from './copy-file.js'
