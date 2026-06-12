// noteNode.js
// Demo node: no handles at all — a free-floating sticky note with custom styling.

import { createNode } from './BaseNode';

export const NoteNode = createNode({
  title: 'Note',
  accent: '#eab308',
  width: 240,
  fields: [
    {
      name: 'note',
      label: 'Comment',
      type: 'textarea',
      defaultValue: 'Annotate your pipeline here...',
    },
  ],
});
