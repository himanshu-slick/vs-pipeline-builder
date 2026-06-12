// delayNode.js
// Demo node: number field plus a custom-rendered body via the `render` escape hatch.

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const DelayNode = createNode({
  title: 'Delay',
  accent: '#14b8a6',
  fields: [
    { name: 'seconds', label: 'Seconds', type: 'number', defaultValue: 5 },
  ],
  render: ({ values }) => (
    <span style={{ color: '#6b7280', fontStyle: 'italic' }}>
      Holds data for {values.seconds || 0}s before passing it on.
    </span>
  ),
  handles: [
    { type: 'target', position: Position.Left, id: 'input' },
    { type: 'source', position: Position.Right, id: 'output' },
  ],
});
