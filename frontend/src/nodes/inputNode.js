// inputNode.js

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const InputNode = createNode({
  title: 'Input',
  accent: '#10b981',
  fields: [
    {
      name: 'inputName',
      label: 'Name',
      type: 'text',
      defaultValue: (id) => id.replace('customInput-', 'input_'),
    },
    {
      name: 'inputType',
      label: 'Type',
      type: 'select',
      options: ['Text', 'File'],
      defaultValue: 'Text',
    },
  ],
  handles: [
    { type: 'source', position: Position.Right, id: 'value' },
  ],
});
