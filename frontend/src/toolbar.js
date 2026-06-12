// toolbar.js

import { DraggableNode } from './draggableNode';
import { toolbarNodes } from './nodes';

export const PipelineToolbar = () => {

    return (
        <div className="toolbar">
            <span className="toolbar__label">Nodes</span>
            {toolbarNodes.map(({ type, label, accent }) => (
                <DraggableNode key={type} type={type} label={label} accent={accent} />
            ))}
        </div>
    );
};
