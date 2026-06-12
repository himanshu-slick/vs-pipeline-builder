// llmNode.js

import { Position } from 'reactflow';
import { createNode } from './BaseNode';

export const LLMNode = createNode({
  title: 'LLM',
  accent: '#6366f1',
  description: 'This is a LLM.',
  handles: [
    { type: 'target', position: Position.Left, id: 'system', label: 'system' },
    { type: 'target', position: Position.Left, id: 'prompt', label: 'prompt' },
    { type: 'source', position: Position.Right, id: 'response' },
  ],
});
