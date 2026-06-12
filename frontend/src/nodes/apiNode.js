// apiNode.js
// Demo node: mixed field types (select + text + checkbox) with a wider layout.

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const APINode = createNode({
  title: 'API Request',
  accent: '#ef4444',
  width: 240,
  fields: [
    {
      name: 'method',
      label: 'Method',
      type: 'select',
      options: ['GET', 'POST', 'PUT', 'DELETE'],
      defaultValue: 'GET',
    },
    {
      name: 'url',
      label: 'URL',
      type: 'text',
      defaultValue: 'https://api.example.com',
    },
    { name: 'parseJson', label: 'Parse response as JSON', type: 'checkbox' },
  ],
  handles: [
    { type: 'target', position: Position.Left, id: 'body', label: 'body' },
    { type: 'source', position: Position.Right, id: 'response' },
  ],
});
