// conditionNode.js
// Demo node: branching — two labeled outputs on the same side.

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const ConditionNode = createNode({
  title: 'Condition',
  accent: '#f97316',
  description: 'Routes the input based on the expression.',
  fields: [
    {
      name: 'expression',
      label: 'Expression',
      type: 'text',
      defaultValue: '{{input}} > 0',
    },
  ],
  handles: [
    { type: 'target', position: Position.Left, id: 'input' },
    { type: 'source', position: Position.Right, id: 'true', label: 'true' },
    { type: 'source', position: Position.Right, id: 'false', label: 'false' },
  ],
});
