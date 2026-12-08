/**
 * The receipt view's styles (`receiptView.ts` writes the markup they style, inside an element of class `rv`). A module
 * of its own with no imports, so a page's build reads the styles without loading the receipt rules.
 */
export const RECEIPT_VIEW_STYLE = `
.rv header{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;padding:20px 22px 14px;border-bottom:1px solid var(--line)}
.rv h1{font-size:19px;line-height:1.3;margin:0;display:flex;gap:9px;align-items:center;text-wrap:balance}
.rv h1 svg{flex:none;color:var(--accent)}
.rv .sealed{margin:4px 0 0;color:var(--muted);font-size:13.5px}
.rv .badge{flex:none;font-size:13px;font-weight:600;padding:3px 10px;border-radius:999px}
.rv .valid{color:var(--ok-fg);background:var(--ok-bg)}.rv .invalid, .rv .withdrawn{color:var(--bad-fg);background:var(--bad-bg)}
.rv .suspended, .rv .corrected{color:var(--warn-fg);background:var(--warn-bg)}.rv .replaced, .rv .unknown{color:var(--grey-fg);background:var(--grey-bg)}
.rv .state{margin:0;padding:12px 22px;border-bottom:1px solid var(--line);font-weight:500}
.rv section{padding:14px 22px;border-bottom:1px solid var(--line)}
.rv dl{display:grid;grid-template-columns:160px minmax(0,1fr);gap:8px 16px;margin:0}
.rv dt{color:var(--muted);font-size:13.5px;padding-top:1px}.rv dd{margin:0;min-width:0;overflow-wrap:anywhere}
.rv .amounts{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:2px}.rv .amounts span{white-space:nowrap}
.rv .sub{color:var(--muted);font-size:13.5px}
.rv details{margin-top:4px}.rv summary{cursor:pointer;color:var(--accent);font-size:13.5px}
.rv ul{margin:6px 0 0;padding-left:18px}.rv li{margin:2px 0}
.rv a{color:var(--accent)}
.rv footer{padding:14px 22px 20px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
.rv footer p{margin:0;color:var(--muted);font-size:13.5px;max-width:65ch}
.rv .button{display:inline-block;padding:8px 14px;border-radius:7px;border:1px solid var(--line);background:var(--bg);color:var(--fg);text-decoration:none;font-weight:500;font-size:14px}
.rv .empty{padding:28px 22px}.rv .empty p{margin:6px 0 0;color:var(--muted)}
@media (max-width:560px){.rv dl{grid-template-columns:minmax(0,1fr);gap:2px 0}.rv dd{margin-bottom:8px}.rv header, .rv section, .rv footer, .rv .state{padding-left:16px;padding-right:16px}}
`;
