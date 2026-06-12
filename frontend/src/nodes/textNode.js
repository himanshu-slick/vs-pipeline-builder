// textNode.js

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const TextNode = createNode({
  title: 'Text',
  accent: '#8b5cf6',
  fields: [
    { name: 'text', label: 'Text', type: 'text', defaultValue: '{{input}}' },
  ],
  handles: [
    { type: 'source', position: Position.Right, id: 'output' },
  ],
});
