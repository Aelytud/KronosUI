# CopyValue

A value people copy all the time — IPs, MACs, tokens, kubeconfig names — with a copy button right after it.

- The button is half-visible until the row is hovered or focused; after copying it turns into a green check for 1.4 s and the tooltip says “Copied”.
- `copy` lets you copy something other than what is shown (the file content behind `k8s-mgmt.yaml`). Mono by default; `mono: false` for names.
- Works in KeyValue, tables and inspectors without shifting the layout.

Example: [`examples/CopyValue.html`](../../examples/CopyValue.html)
