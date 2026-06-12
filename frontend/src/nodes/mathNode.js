// mathNode.js
// Demo node: multiple auto-spaced, labeled inputs on one side.

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const MathNode = createNode({
  title: 'Math',
  accent: '#0ea5e9',
  fields: [
    {
      name: 'operation',
      label: 'Operation',
      type: 'select',
      options: ['Add', 'Subtract', 'Multiply', 'Divide'],
      defaultValue: 'Add',
    },
  ],
  handles: [
    { type: 'target', position: Position.Left, id: 'a', label: 'a' },
    { type: 'target', position: Position.Left, id: 'b', label: 'b' },
    { type: 'source', position: Position.Right, id: 'result' },
  ],
});
