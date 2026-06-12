# VectorShift — Frontend Technical Assessment

A visual **pipeline builder** built with React and [React Flow](https://reactflow.dev/). Users drag node types from a toolbar onto a canvas, connect them with edges, and (eventually) submit the resulting graph to a backend for parsing.

The centerpiece of this submission is a **declarative node abstraction**: instead of each node being a hand-written React component full of duplicated JSX, state wiring, and handle-positioning math, a node is now a small config object. Creating a new node takes ~15 lines and zero knowledge of React Flow internals.

---

## Table of Contents

- [Quick Start](#quick-start)
- [Repository Structure](#repository-structure)
- [The Problem](#the-problem)
- [The Node Abstraction](#the-node-abstraction)
  - [Architecture at a Glance](#architecture-at-a-glance)
  - [Node Config Reference](#node-config-reference)
  - [Field Spec](#field-spec)
  - [Handle Spec](#handle-spec)
  - [Automatic Handle Spacing](#automatic-handle-spacing)
  - [Theming](#theming)
  - [Store Synchronization](#store-synchronization)
  - [Escape Hatches](#escape-hatches)
- [How to Add a New Node](#how-to-add-a-new-node)
- [Node Catalog](#node-catalog)
- [Design Decisions](#design-decisions)
- [Verification](#verification)

---

## Quick Start

### Frontend

```bash
cd frontend
npm install
npm start          # dev server on http://localhost:3000
npm run build      # production build
```

### Backend

The FastAPI backend analyzes submitted pipelines (the Submit button requires it):

```bash
cd backend
pip install fastapi uvicorn
uvicorn main:app --reload   # http://localhost:8000
```

---

## Repository Structure

```
frontend_technical_assessment/
├── backend/
│   └── main.py                  # FastAPI: /pipelines/parse (counts + DAG check)
└── frontend/
    └── src/
        ├── App.js               # Top-level layout: toolbar + canvas + submit
        ├── ui.js                # React Flow canvas, drag-and-drop handling
        ├── toolbar.js           # Renders draggable node chips (registry-driven)
        ├── draggableNode.js     # A single draggable toolbar chip
        ├── store.js             # zustand store: nodes, edges, field updates
        ├── submit.js            # Submit button: POSTs pipeline, alerts analysis
        └── nodes/
            ├── BaseNode.js      # ★ The abstraction: theme + BaseNode + createNode
            ├── index.js         # ★ Node registry: single source of truth
            ├── inputNode.js     # Original 4 nodes, refactored to configs
            ├── llmNode.js
            ├── outputNode.js
            ├── textNode.js
            ├── mathNode.js      # 5 demo nodes showcasing the abstraction
            ├── apiNode.js
            ├── conditionNode.js
            ├── noteNode.js
            └── delayNode.js
```

---

## The Problem

Originally, each node was a standalone component (~40 lines) that repeated the same boilerplate:

- a container `<div>` with hard-coded inline styles,
- a `useState` + change handler **per field**,
- hand-placed `<Handle>` elements, including manual offset math when one side had
  multiple handles (`style={{top: `${100/3}%`}}`),
- and local-only state — typed values never reached the zustand store, so the
  pipeline data didn't actually contain what the user entered.

Adding a node meant copying a file, editing it carefully, and then also updating two
hand-maintained lists (`nodeTypes` in `ui.js` and the chips in `toolbar.js`). Restyling
all nodes meant editing every file. This scales linearly in effort and bugs.

## The Node Abstraction

### Architecture at a Glance

```
 nodes/mathNode.js            nodes/BaseNode.js                 nodes/index.js
┌─────────────────┐        ┌──────────────────────┐          ┌─────────────────┐
│ createNode({    │ ─────▶ │ createNode(config)   │          │ registry = {    │
│   title, accent,│        │   └─▶ <BaseNode/>    │ ───────▶ │   math: {...},  │
│   fields: [...],│        │       ├─ nodeTheme   │          │   llm:  {...},  │
│   handles: [...]│        │       ├─ fields      │          │ }               │
│ })              │        │       ├─ handles     │          │  ├─▶ nodeTypes  │──▶ ui.js
└─────────────────┘        │       └─ store sync  │          │  └─▶ toolbarNodes│──▶ toolbar.js
                           └──────────────────────┘          └─────────────────┘
```

Three pieces:

1. **`createNode(config)`** ([BaseNode.js](frontend/src/nodes/BaseNode.js)) — a factory that turns a plain config object into a React Flow node component. All rendering, state, store wiring, and handle layout are delegated to the shared `BaseNode`.
2. **`nodeTheme`** (same file) — one exported style object that controls the look of *every* node: container, header, body, form controls, handle labels. Restyling the whole app is a one-file change.
3. **The registry** ([nodes/index.js](frontend/src/nodes/index.js)) — a single map pairing each node's type string with its component and toolbar label. `ui.js` (canvas `nodeTypes`) and `toolbar.js` (draggable chips) are both *derived* from it, so they can never drift out of sync and never need editing again.

### Node Config Reference

```js
export const MyNode = createNode({
  title: 'My Node',                   // header text (required)
  accent: '#6366f1',                  // header color (optional, theme default)
  description: 'What this node does', // static caption above fields (optional)
  width: 240,                         // overrides theme width (optional)
  fields: [ /* Field spec[] */ ],     // editable controls (optional)
  handles: [ /* Handle spec[] */ ],   // connection points (optional)
  render: ({ id, data, values, setValue }) => JSX,  // custom body (optional)
});
```

| Key | Type | Required | Description |
|---|---|---|---|
| `title` | `string` | ✅ | Shown in the colored header bar; also used for the component's `displayName` in DevTools. |
| `accent` | CSS color | — | Header background. Falls back to `nodeTheme.accent`. |
| `description` | `string` | — | Muted static text rendered above the fields. |
| `width` | `number` | — | Per-node width override (default `200`). |
| `fields` | `Field[]` | — | Editable controls; values auto-sync to the store. |
| `handles` | `HandleSpec[]` | — | Connection points; auto-spaced per side. |
| `render` | `function` | — | Escape hatch for arbitrary custom body JSX (receives live `values` and `setValue`). |

### Field Spec

```js
{ name: 'inputName', label: 'Name', type: 'text',
  defaultValue: (id) => id.replace('customInput-', 'input_') }
```

| Key | Type | Description |
|---|---|---|
| `name` | `string` | Key under which the value is stored in the node's `data` (and the zustand store). Existing keys like `inputName` / `outputType` are preserved for data compatibility. |
| `label` | `string` | Text rendered above the control. |
| `type` | `'text' \| 'textarea' \| 'select' \| 'number' \| 'checkbox'` | Which control to render. Unknown types fall back to `text`. |
| `options` | `string[]` | Choices for `select`. |
| `autosize` | `boolean` | `textarea` only: the textarea grows vertically with its content (no scrollbar), and the **node widens** to fit the longest line — from the theme width up to a 440px cap, after which text wraps and the node grows downward instead. |
| `defaultValue` | value **or** `(id, data) => value` | Initial value when the node has no stored data. The function form supports id-derived defaults like auto-naming (`input_1`, `input_2`, …). Checkboxes default to `false`, everything else to `''`. |

Value resolution order: **stored `data[name]`** → **config `defaultValue`** → **type-appropriate empty value**. Stored values are checked with `!== undefined` so falsy-but-real values (`false`, `''`, `0`) survive.

### Handle Spec

```js
{ type: 'target', position: Position.Left, id: 'prompt', label: 'prompt' }
```

| Key | Type | Description |
|---|---|---|
| `type` | `'source' \| 'target'` | Output vs. input handle. |
| `position` | `Position.Left/Right/Top/Bottom` | Which side of the node. |
| `id` | `string` | Suffix only — the full React Flow handle id is generated as `` `${nodeId}-${id}` ``, matching the original convention (`customInput-1-value`), so edge semantics are unchanged. |
| `label` | `string` | Optional 9px pill rendered next to the handle (e.g. `system`/`prompt` on the LLM node, `true`/`false` on Condition). |
| `style` | object | Optional manual override; setting `top`/`left` opts that handle out of auto-spacing. |

### Dynamic Handles

`handles` may also be a **function of the live field values** — `(values, id) =>
HandleSpec[]` — for nodes whose connection points depend on what the user types.
The Text node uses this to implement VectorShift-style variables:

```js
// textNode.js — one target handle per {{ variable }} in the text
handles: ({ text }) => [
  ...extractVariables(text).map((name) => ({
    type: 'target', position: Position.Left, id: name, label: name,
  })),
  { type: 'source', position: Position.Right, id: 'output' },
],
```

`extractVariables` matches `{{ name }}` where `name` is a valid JavaScript
identifier (`/\{\{\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\}\}/g`), deduplicated in order
of first appearance — so typing `Hello {{name}}, order {{orderId}}` instantly grows
two labeled target handles on the node's left edge, and deleting a variable removes
its handle again.

`BaseNode` does the bookkeeping dynamic handles require:

- calls React Flow's `updateNodeInternals(id)` whenever the handle set changes, so
  edges re-anchor to the new handle positions;
- **removes stale edges** from the store when a handle they were connected to
  disappears (otherwise React Flow logs errors for edges pointing at missing
  handles).

Any node — not just Text — can use a handle function; it composes with
auto-spacing and labels like a static array.

### Automatic Handle Spacing

Handles are grouped by side; *n* handles on one side are placed at `i·100/(n+1)%`
(for 2 handles: 33.3% / 66.6% — exactly the fractions the original LLM node
hard-coded by hand). Left/right handles distribute vertically, top/bottom handles
horizontally. A side with a single handle keeps React Flow's centered default, and
any handle with an explicit offset in `style` is left alone. Labels reuse the same
computed offset, so dot and label always align.

### Theming

The app uses a two-layer styling system:

1. **Design tokens** in [index.css](frontend/src/index.css) (`:root` CSS variables) —
   the palette (indigo/violet brand, dark ink surfaces, light canvas), typography
   (Inter), radii, and shadows. Every surface of the app (header, toolbar, canvas,
   React Flow chrome, nodes, submit button) reads from these tokens, so a palette
   change in one place re-themes everything.
2. **Node structure styles** in the exported `nodeTheme` object in
   [BaseNode.js](frontend/src/nodes/BaseNode.js), whose values reference the tokens
   (`var(--border)`, `var(--surface)`, …). Interactive states (hover shadow,
   selection ring, input focus ring) live in `index.css` under `.vs-node` /
   `.vs-control`, since inline styles can't express pseudo-states.

```js
export const nodeTheme = {
  accent:    ...,  // default header color
  container: ...,  // card: size, border, radius, shadow, font
  header:    ...,  // title bar
  body:      ...,  // field stack (flex column + gap)
  description: ...,
  fieldLabel:  ...,
  control:     ...,  // every <input>/<select>/<textarea>
  handleLabel: ...,  // the tiny handle pills
};
```

Change a value here and **all nine nodes restyle at once** — that is the
"apply styles across nodes" requirement made concrete. Per-node variation is
intentionally limited to `accent` and `width` to keep the family visually coherent.

### Store Synchronization

Every field edit goes through one path:

```js
const setValue = (name, value) => {
  setValues((prev) => ({ ...prev, [name]: value }));  // instant local UI
  updateNodeField(id, name, value);                   // zustand store
};
```

The original nodes only used local `useState`, so the store's `updateNodeField`
action existed but was never called — user input was invisible to the pipeline.
Now `node.data` always reflects the UI, which is what a submit/parse step needs.
All form controls also carry React Flow's `nodrag` class so interacting with an
input doesn't drag the node around the canvas.

### Escape Hatches

The abstraction is declarative but not a straitjacket:

1. **`render({ id, data, values, setValue })`** — inject arbitrary JSX into the body, with read/write access to live field state. See the Delay node, whose caption updates as you type.
2. **Manual handle `style`** — opt any handle out of auto-spacing.
3. **`width` / `accent`** — per-node sizing and color.
4. **`BaseNode` itself is exported** — a truly bespoke node could compose it directly instead of using `createNode`.

---

## How to Add a New Node

**Step 1** — create the config file (this is the entire component):

```js
// nodes/translateNode.js
import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const TranslateNode = createNode({
  title: 'Translate',
  accent: '#ec4899',
  fields: [
    { name: 'language', label: 'Target language', type: 'select',
      options: ['Spanish', 'French', 'Japanese'], defaultValue: 'Spanish' },
  ],
  handles: [
    { type: 'target', position: Position.Left, id: 'text' },
    { type: 'source', position: Position.Right, id: 'translated' },
  ],
});
```

**Step 2** — register it in [nodes/index.js](frontend/src/nodes/index.js):

```js
translate: { component: TranslateNode, label: 'Translate' },
```

**Done.** The toolbar chip and the canvas node type both appear automatically —
`ui.js` and `toolbar.js` are never edited.

---

## Node Catalog

The four original nodes were refactored onto the abstraction (each ~40 lines → ~15
lines of config, identical behavior and data keys). Five new nodes were added, each
chosen to exercise a different capability:

| Node | Type key | Inputs | Outputs | Demonstrates |
|---|---|---|---|---|
| **Input** | `customInput` | — | `value` | Function `defaultValue` (id-derived auto-naming `input_1`, `input_2`…) |
| **LLM** | `llm` | `system`, `prompt` | `response` | Field-less node; auto-spaced + labeled multi-handles |
| **Output** | `customOutput` | `value` | — | Target-only node |
| **Text** | `text` | one per `{{ variable }}` | `output` | **Dynamic handles** (a labeled target per `{{ variable }}` in the text) + **autosize** (node grows/shrinks with content) |
| **Math** | `math` | `a`, `b` | `result` | Two labeled inputs on one side + select field |
| **API Request** | `api` | `body` | `response` | Mixed field types (select + text + **checkbox**), `width` override |
| **Condition** | `condition` | `input` | `true`, `false` | Branching — two labeled **outputs** on one side |
| **Note** | `note` | — | — | Zero handles (pure annotation), **textarea** field |
| **Delay** | `delay` | `input` | `output` | **number** field + the `render` escape hatch (live reactive caption) |

---

## Backend Integration

Clicking **Submit** (top-right of the header) sends the current pipeline to the
backend and reports the analysis in an alert.

**Frontend** ([submit.js](frontend/src/submit.js)) — reads the live `nodes` and
`edges` from the zustand store (via `useStore.getState()`, so the button never
re-renders while you edit the canvas) and `POST`s them as JSON to
`http://localhost:8000/pipelines/parse`. While the request is in flight the button
shows "Analyzing…" and is disabled. On success it alerts:

```
Pipeline analysis
──────────────────
Nodes: 7
Edges: 5
Valid DAG: No ✗ — your pipeline contains a cycle
```

On failure (e.g. backend not running) it alerts the error along with the command
needed to start the backend.

**Backend** ([main.py](backend/main.py)) — `POST /pipelines/parse` accepts
`{ nodes: [...], edges: [...] }` (React Flow objects pass through unmodified; only
`id`, `source`, and `target` are used) and responds with:

```json
{ "num_nodes": 7, "num_edges": 5, "is_dag": false }
```

The DAG check is **Kahn's algorithm** (topological sort): repeatedly remove
nodes with in-degree 0; the graph is a DAG iff every node gets removed — any
cycle leaves its members with nonzero in-degree forever. Edges referencing
unknown node ids are ignored rather than crashing the analysis. CORS middleware
is enabled because the dev frontend and the API run on different ports.

## Design Decisions

- **Configs over components.** ~80% of every original node was identical shell; the config captures only the ~20% that differs. The shell now exists exactly once.
- **A registry as single source of truth.** Canvas and toolbar are projections of one object, eliminating a class of "added the node but forgot the toolbar" bugs. `nodeTypes` is built at module scope, preserving the stable-reference requirement React Flow has for that prop.
- **Backward compatibility preserved.** Type strings (`customInput`, `llm`, …), data keys (`inputName`, `outputType`, `text`), and handle-id format (`${nodeId}-${suffix}`) are all unchanged — this is a refactor of structure, not of the data model.
- **`minHeight` instead of fixed `height`.** The original hard 80px would overflow with 3+ fields; nodes now grow with content while keeping the original footprint when small.
- **One write path for field state.** Local state for responsiveness, store update for correctness — in a single `setValue`, so they can't diverge.
- **Deliberately small escape hatches.** Per-node freedom is limited to `accent`, `width`, manual handle offsets, and `render` — enough to never feel boxed in, little enough that all nodes stay visually consistent.

## Verification

- `npm run build` compiles cleanly. (The only warning — missing `useCallback`
  dependencies in `ui.js` — pre-dates this change.)
- All nine node types were rendered on a live dev server: toolbar chips appear from
  the registry, drops create nodes, defaults resolve correctly (`input_1`,
  `{{input}}`, …), multi-handles space and label themselves, and field edits update
  with **zero console errors**.
