// submit.js

import { useState } from 'react';
import { useStore } from './store';

const PARSE_URL = 'http://localhost:8000/pipelines/parse';

export const SubmitButton = () => {
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async () => {
        const { nodes, edges } = useStore.getState();
        setSubmitting(true);
        try {
            const response = await fetch(PARSE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nodes, edges }),
            });
            if (!response.ok) {
                throw new Error(`Server responded with ${response.status}`);
            }
            const { num_nodes, num_edges, is_dag } = await response.json();
            alert(
                'Pipeline analysis\n' +
                '──────────────────\n' +
                `Nodes: ${num_nodes}\n` +
                `Edges: ${num_edges}\n` +
                `Valid DAG: ${is_dag
                    ? 'Yes ✓ — no cycles detected'
                    : 'No ✗ — your pipeline contains a cycle'}`
            );
        } catch (error) {
            alert(
                'Could not analyze the pipeline.\n\n' +
                `${error.message}\n\n` +
                'Make sure the backend is running:\n' +
                'cd backend && uvicorn main:app --reload'
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <button
            className="submit-btn"
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
        >
            {submitting ? 'Analyzing…' : 'Submit'}
        </button>
    );
}
