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

// Single place to restyle every node in the pipeline.
export const nodeTheme = {
  accent: '#6366f1',
  container: {
    position: 'relative',
    width: 200,
    minHeight: 80,
    border: '1px solid #d1d5db',
    borderRadius: 8,
    background: '#ffffff',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.12)',
    fontFamily: 'ui-sans-serif, system-ui, sans-serif',
    fontSize: 12,
  },
  header: {
    padding: '6px 10px',
    borderBottom: '1px solid #e5e7eb',
    borderRadius: '8px 8px 0 0',
    fontWeight: 600,
    color: '#ffffff',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    padding: '8px 10px',
  },
  description: {
    color: '#6b7280',
  },
  fieldLabel: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    color: '#374151',
  },
  control: {
    fontSize: 12,
    padding: '3px 6px',
    border: '1px solid #d1d5db',
    borderRadius: 4,
  },
  handleLabel: {
    position: 'absolute',
    fontSize: 9,
    color: '#6b7280',
    background: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 3,
    padding: '0 3px',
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
          <select className="nodrag" style={nodeTheme.control} value={value} onChange={onChange}>
            {field.options.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );
      case 'textarea':
        return (
          <textarea
            className="nodrag"
            style={{ ...nodeTheme.control, resize: 'vertical' }}
            rows={3}
            value={value}
            onChange={onChange}
          />
        );
      case 'checkbox':
        return (
          <input className="nodrag" type="checkbox" checked={value} onChange={onChange} />
        );
      case 'number':
        return (
          <input className="nodrag" type="number" style={nodeTheme.control} value={value} onChange={onChange} />
        );
      default:
        return (
          <input className="nodrag" type="text" style={nodeTheme.control} value={value} onChange={onChange} />
        );
    }
  };

  const handles = withAutoOffsets(config.handles);
  const accent = config.accent ?? nodeTheme.accent;

  return (
    <div style={{ ...nodeTheme.container, width: config.width ?? nodeTheme.container.width }}>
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
  return NodeComponent;
};
