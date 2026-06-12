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
//     autosize: true,                     // textarea only: grow node width/height with content
//     defaultValue: value | (id, data) => value }
//
// Handle spec:
//   { type: 'source' | 'target',
//     position: Position.Left | Position.Right | Position.Top | Position.Bottom,
//     id: 'value',                        // suffix; full id becomes `${nodeId}-value`
//     label: 'prompt',                    // optional tiny label next to the handle
//     style: {...} }                      // optional override (e.g. custom offset)
//
// `handles` may also be a FUNCTION of the live field values — `(values, id) =>
// HandleSpec[]` — for nodes whose connection points depend on user input (e.g.
// the Text node creates a target handle per `{{ variable }}` it finds). Handle
// changes are propagated to React Flow automatically, and edges pointing at
// handles that no longer exist are removed from the store.
// ----------------------------------------------------------------------------

import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { Handle, useUpdateNodeInternals } from 'reactflow';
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
  // Rendered OUTSIDE the node, beside its handle (VectorShift-style), so
  // labels never overlap the node's content however many handles there are.
  handleLabel: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    color: 'var(--text-muted)',
    background: 'rgba(255, 255, 255, 0.92)',
    border: '1px solid var(--border)',
    borderRadius: 4,
    padding: '1px 5px',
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

// Width bounds for nodes with an autosize textarea: start at the theme width,
// grow with the longest line, cap before the node gets unwieldy.
const AUTOSIZE_MAX_WIDTH = 440;
const AUTOSIZE_CHAR_WIDTH = 7.2; // ~px per character at 12px Inter

export const BaseNode = ({ id, data, config }) => {
  const updateNodeField = useStore((state) => state.updateNodeField);
  const updateNodeInternals = useUpdateNodeInternals();
  const textareaRefs = useRef({});
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      (config.fields ?? []).map((f) => [f.name, resolveDefault(f, id, data)])
    )
  );

  const setValue = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    updateNodeField(id, name, value);
  };

  // Resolve handles: static array, or a function of the live field values.
  const handles = withAutoOffsets(
    typeof config.handles === 'function' ? config.handles(values, id) : config.handles
  );

  // When the handle set changes (dynamic handles), React Flow must re-measure
  // the node so edges anchor correctly, and edges left pointing at handles
  // that no longer exist must be dropped from the store.
  const handleKey = handles.map((h) => `${h.type}:${h.id}`).join(',');
  useEffect(() => {
    updateNodeInternals(id);
    const { edges, onEdgesChange } = useStore.getState();
    const valid = new Set(handles.map((h) => `${id}-${h.id}`));
    const stale = edges.filter(
      (e) =>
        (e.source === id && e.sourceHandle && !valid.has(e.sourceHandle)) ||
        (e.target === id && e.targetHandle && !valid.has(e.targetHandle))
    );
    if (stale.length) {
      onEdgesChange(stale.map((e) => ({ id: e.id, type: 'remove' })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleKey, id, updateNodeInternals]);

  // Grow autosize textareas to fit their content. Runs after render so the
  // measurement sees the node's final width (which itself depends on content).
  useLayoutEffect(() => {
    Object.values(textareaRefs.current).forEach((el) => {
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + 2}px`;
    });
  });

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
            ref={
              field.autosize
                ? (el) => { textareaRefs.current[field.name] = el; }
                : undefined
            }
            style={{
              ...nodeTheme.control,
              resize: field.autosize ? 'none' : 'vertical',
              overflow: field.autosize ? 'hidden' : undefined,
            }}
            rows={field.autosize ? 1 : 3}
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

  const accent = config.accent ?? nodeTheme.accent;

  // Nodes with an autosize textarea widen to fit their longest line (capped),
  // so short text stays compact and long lines stay visible before wrapping.
  let width = config.width ?? nodeTheme.container.width;
  const autosizeField = (config.fields ?? []).find((f) => f.autosize);
  if (autosizeField) {
    const longestLine = String(values[autosizeField.name] ?? '')
      .split('\n')
      .reduce((max, line) => Math.max(max, line.length), 0);
    width = Math.min(
      AUTOSIZE_MAX_WIDTH,
      Math.max(width, Math.round(longestLine * AUTOSIZE_CHAR_WIDTH) + 48)
    );
  }

  return (
    <div className="vs-node" style={{ ...nodeTheme.container, width }}>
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
          key={`${h.type}-${h.id}`}
          type={h.type}
          position={h.position}
          id={`${id}-${h.id}`}
          style={h.style}
        />
      ))}
      {handles.map((h) =>
        h.label ? (
          <span
            key={`${h.type}-${h.id}-label`}
            style={{
              ...nodeTheme.handleLabel,
              top: h.style?.top ?? '50%',
              ...(h.position === 'left'
                ? { right: '100%', marginRight: 9 }
                : { left: '100%', marginLeft: 9 }),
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
