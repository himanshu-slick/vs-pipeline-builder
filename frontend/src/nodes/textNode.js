// textNode.js

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

// Matches {{ variableName }} where variableName is a valid JS identifier
// (letter/underscore/$ start, then letters/digits/underscores/$).
const VARIABLE_RE = /\{\{\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\}\}/g;

// Unique variable names in order of first appearance.
export const extractVariables = (text) => {
  const seen = new Set();
  for (const match of String(text ?? '').matchAll(VARIABLE_RE)) {
    seen.add(match[1]);
  }
  return [...seen];
};

export const TextNode = createNode({
  title: 'Text',
  accent: '#8b5cf6',
  fields: [
    {
      name: 'text',
      label: 'Text',
      type: 'textarea',
      autosize: true,
      defaultValue: '{{input}}',
    },
  ],
  // One target handle per {{ variable }} in the text, plus the fixed output.
  handles: ({ text }) => [
    ...extractVariables(text).map((name) => ({
      type: 'target',
      position: Position.Left,
      id: name,
      label: name,
    })),
    { type: 'source', position: Position.Right, id: 'output' },
  ],
});
