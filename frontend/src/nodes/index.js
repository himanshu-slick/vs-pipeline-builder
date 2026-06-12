// nodes/index.js
// ----------------------------------------------------------------------------
// Node registry. Adding a node to the app is a two-step process:
//   1. Declare the node with `createNode` in its own file.
//   2. Add one entry here — the canvas (nodeTypes) and the toolbar
//      (toolbarNodes) both derive from this registry automatically.
// ----------------------------------------------------------------------------

import { InputNode } from './inputNode';
import { LLMNode } from './llmNode';
import { OutputNode } from './outputNode';
import { TextNode } from './textNode';
import { MathNode } from './mathNode';
import { APINode } from './apiNode';
import { ConditionNode } from './conditionNode';
import { NoteNode } from './noteNode';
import { DelayNode } from './delayNode';

const registry = {
  customInput: { component: InputNode, label: 'Input' },
  llm: { component: LLMNode, label: 'LLM' },
  customOutput: { component: OutputNode, label: 'Output' },
  text: { component: TextNode, label: 'Text' },
  math: { component: MathNode, label: 'Math' },
  api: { component: APINode, label: 'API' },
  condition: { component: ConditionNode, label: 'Condition' },
  note: { component: NoteNode, label: 'Note' },
  delay: { component: DelayNode, label: 'Delay' },
};

// type -> component map for ReactFlow's `nodeTypes` prop
export const nodeTypes = Object.fromEntries(
  Object.entries(registry).map(([type, { component }]) => [type, component])
);

// [{ type, label, accent }] list for the drag-and-drop toolbar
export const toolbarNodes = Object.entries(registry).map(([type, { label, component }]) => ({
  type,
  label,
  accent: component.nodeConfig?.accent,
}));

// type -> accent color map (toolbar dots, minimap node colors)
export const nodeAccents = Object.fromEntries(
  Object.entries(registry).map(([type, { component }]) => [
    type,
    component.nodeConfig?.accent,
  ])
);
