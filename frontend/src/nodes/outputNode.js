// outputNode.js

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const OutputNode = createNode({
  title: 'Output',
  accent: '#f59e0b',
  fields: [
    {
      name: 'outputName',
      label: 'Name',
      type: 'text',
      defaultValue: (id) => id.replace('customOutput-', 'output_'),
    },
    {
      name: 'outputType',
      label: 'Type',
      type: 'select',
      options: ['Text', 'Image'],
      defaultValue: 'Text',
    },
  ],
  handles: [
    { type: 'target', position: Position.Left, id: 'value' },
  ],
});
