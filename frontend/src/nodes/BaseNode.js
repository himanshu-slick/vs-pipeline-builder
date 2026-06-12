// BaseNode.js
// ----------------------------------------------------------------------------
// Shared abstraction for all pipeline nodes.
//
// A node is declared with a single config object passed to `createNode`:
//
//   export const MyNode = createNode({
//     title: 'My Node',                   // header text
//     accent: '#6366f1',                  // optional accent color for the header
//     description: 'What this node does', // optional static caption in the body
//     width: 220,                         // optional per-node size overrides
//     fields: [...],                      // editable controls, synced to node data
//     handles: [...],                     // connection points (auto-spaced per side)
//     render: ({ id, data, values, setValue }) => JSX, // optional custom body
//   });
//
// Field spec:
//   { name: 'inputName',                  // key in node data
//     label: 'Name',
//     type: 'text' | 'textarea' | 'select' | 'number' | 'checkbox',
//     options: ['A', 'B'],                // for 'select'
//     defaultValue: value | (id, data) => value }
//
// Handle spec:
//   { type: 'source' | 'target',
//     position: Position.Left | Position.Right | Position.Top | Position.Bottom,
//     id: 'value',                        // suffix; full id becomes `${nodeId}-value`
//     label: 'prompt',                    // optional tiny label next to the handle
//     style: {...} }                      // optional override (e.g. custom offset)
// ----------------------------------------------------------------------------

import { useState } from 'react';
import { Handle } from 'reactflow';
import { useStore } from '../store';

// Single place to restyle every node in the pipeline. Colors, radii, and
// shadows come from the design tokens in index.css (:root variables), so the
// whole app — nodes included — re-themes from one palette. Hover/selected/
// focus states live in index.css under `.vs-node` / `.vs-control`.
export const nodeTheme = {
  accent: 'var(--primary)',
  container: {
    position: 'relative',
    width: 200,
    minHeight: 80,
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    background: 'var(--surface)',
    fontFamily: 'var(--font)',
    fontSize: 12,
  },
  header: {
    padding: '7px 12px',
    borderRadius: 'calc(var(--radius) - 1px) calc(var(--radius) - 1px) 0 0',
    fontWeight: 600,
    fontSize: 12,
    letterSpacing: '0.02em',
    color: '#ffffff',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
    padding: '10px 12px',
  },
  description: {
    color: 'var(--text-muted)',
    lineHeight: 1.4,
  },
  fieldLabel: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    color: 'var(--text-muted)',
    fontWeight: 500,
  },
  control: {
    fontFamily: 'var(--font)',
    fontSize: 12,
    color: 'var(--text)',
    padding: '5px 8px',
    border: '1px solid var(--border)',
    borderRadius: 6,
    background: 'var(--surface)',
    transition: 'border-color 0.12s ease, box-shadow 0.12s ease',
  },
  handleLabel: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: 500,
    color: 'var(--text-muted)',
    background: 'rgba(255, 255, 255, 0.92)',
    border: '1px solid var(--border)',
    borderRadius: 4,
    padding: '0 4px',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
  },
};

const resolveDefault = (field, id, data) => {
  const stored = data?.[field.name];
  if (stored !== undefined) {
    return stored;
  }
  const dv = field.defaultValue;
  if (typeof dv === 'function') {
    return dv(id, data);
  }
  return dv ?? (field.type === 'checkbox' ? false : '');
};

// Distributes handles evenly along each side of the node unless a handle
// provides its own offset via `style`.
const withAutoOffsets = (handles = []) => {
  const sides = {};
  handles.forEach((h) => {
    (sides[h.position] = sides[h.position] || []).push(h);
  });
  return handles.map((h) => {
    const group = sides[h.position];
    const axis = h.position === 'top' || h.position === 'bottom' ? 'left' : 'top';
    if (group.length === 1 || h.style?.[axis] !== undefined) {
      return h;
    }
    const offset = `${((group.indexOf(h) + 1) * 100) / (group.length + 1)}%`;
    return { ...h, style: { ...h.style, [axis]: offset } };
  });
};

export const BaseNode = ({ id, data, config }) => {
  const updateNodeField = useStore((state) => state.updateNodeField);
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      (config.fields ?? []).map((f) => [f.name, resolveDefault(f, id, data)])
    )
  );

  const setValue = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    updateNodeField(id, name, value);
  };

  const renderField = (field) => {
    const value = values[field.name];
    const onChange = (e) =>
      setValue(field.name, field.type === 'checkbox' ? e.target.checked : e.target.value);

    switch (field.type) {
      case 'select':
        return (
          <select className="nodrag vs-control" style={nodeTheme.control} value={value} onChange={onChange}>
            {field.options.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );
      case 'textarea':
        return (
          <textarea
            className="nodrag vs-control"
            style={{ ...nodeTheme.control, resize: 'vertical' }}
            rows={3}
            value={value}
            onChange={onChange}
          />
        );
      case 'checkbox':
        return (
          <input
            className="nodrag vs-control"
            type="checkbox"
            style={{ alignSelf: 'flex-start', margin: '2px 0' }}
            checked={value}
            onChange={onChange}
          />
        );
      case 'number':
        return (
          <input className="nodrag vs-control" type="number" style={nodeTheme.control} value={value} onChange={onChange} />
        );
      default:
        return (
          <input className="nodrag vs-control" type="text" style={nodeTheme.control} value={value} onChange={onChange} />
        );
    }
  };

  const handles = withAutoOffsets(config.handles);
  const accent = config.accent ?? nodeTheme.accent;

  return (
    <div
      className="vs-node"
      style={{ ...nodeTheme.container, width: config.width ?? nodeTheme.container.width }}
    >
      <div style={{ ...nodeTheme.header, background: accent }}>
        {config.title}
      </div>
      <div style={nodeTheme.body}>
        {config.description && (
          <span style={nodeTheme.description}>{config.description}</span>
        )}
        {(config.fields ?? []).map((field) => (
          <label key={field.name} style={nodeTheme.fieldLabel}>
            {field.label}
            {renderField(field)}
          </label>
        ))}
        {config.render?.({ id, data, values, setValue })}
      </div>
      {handles.map((h) => (
        <Handle
          key={h.id}
          type={h.type}
          position={h.position}
          id={`${id}-${h.id}`}
          style={h.style}
        />
      ))}
      {handles.map((h) =>
        h.label ? (
          <span
            key={`${h.id}-label`}
            style={{
              ...nodeTheme.handleLabel,
              top: h.style?.top ?? '50%',
              [h.position === 'left' ? 'left' : 'right']: 8,
            }}
          >
            {h.label}
          </span>
        ) : null
      )}
    </div>
  );
};

// Factory: turns a node config into a React Flow node component.
export const createNode = (config) => {
  const NodeComponent = ({ id, data }) => (
    <BaseNode id={id} data={data} config={config} />
  );
  NodeComponent.displayName = `${config.title.replace(/\s/g, '')}Node`;
  NodeComponent.nodeConfig = config; // lets the registry derive accents etc.
  return NodeComponent;
};
