export const REPORT_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'SF Mono', 'Cascadia Code', monospace; background: #1e1e1e; color: #d4d4d4; font-size: 13px; }
  .tabs { display: flex; background: #2d2d2d; border-bottom: 1px solid #404040; position: sticky; top: 0; z-index: 10; }
  .tab { padding: 10px 20px; cursor: pointer; border-bottom: 2px solid transparent; color: #888; }
  .tab:hover { color: #d4d4d4; }
  .tab.active { color: #569cd6; border-bottom-color: #569cd6; }
  .tab-content { display: none; padding: 16px; overflow: auto; }
  .tab-content.active { display: block; }
  .tree-node > summary { cursor: pointer; padding: 2px 0; }
  .tree-node > summary:hover { background: #2a2a2a; }
  .key { color: #9cdcfe; }
  .string { color: #ce9178; }
  .number { color: #b5cea8; }
  .boolean { color: #569cd6; }
  .null, .undefined { color: #808080; }
  .bracket { color: #ffd700; }
  .truncated { color: #666; font-style: italic; }
  .diff-entry { padding: 4px 8px; margin: 2px 0; border-radius: 4px; }
  .diff-entry.unexpected { background: #3a1d1d; border-left: 3px solid #f44; }
  .diff-entry.expected { background: #2d2a1d; border-left: 3px solid #fb0; }
  .diff-type { font-weight: bold; margin-right: 8px; }
  .diff-path { color: #9cdcfe; }
  .diff-values { margin: 4px 0 4px 24px; }
  .diff-old { color: #f44; }
  .diff-new { color: #4c4; }
  .unexpected-header { color: #f44; margin: 16px 0 8px; }
  .expected-header { color: #fb0; margin: 16px 0 8px; }
  .pass { color: #4c4; font-size: 16px; padding: 20px; }
  .meta { color: #888; padding: 8px; border-bottom: 1px solid #333; margin-bottom: 8px; }
`

export const REPORT_SCRIPT = `
function showTab(e, id) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  e.target.classList.add('active');
}
`
