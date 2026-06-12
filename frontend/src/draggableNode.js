// draggableNode.js

export const DraggableNode = ({ type, label, accent }) => {
    const onDragStart = (event, nodeType) => {
      const appData = { nodeType }
      event.dataTransfer.setData('application/reactflow', JSON.stringify(appData));
      event.dataTransfer.effectAllowed = 'move';
    };

    return (
      <div
        className={`dnd-chip ${type}`}
        style={{ '--accent': accent }}
        onDragStart={(event) => onDragStart(event, type)}
        draggable
      >
        <span className="dnd-chip__dot" />
        <span>{label}</span>
      </div>
    );
  };
