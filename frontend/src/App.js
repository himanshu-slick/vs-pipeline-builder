import { PipelineToolbar } from './toolbar';
import { PipelineUI } from './ui';
import { SubmitButton } from './submit';

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand__mark">⌁</span>
          Pipeline Builder
          <span className="brand__tag">frontend assessment</span>
        </div>
        <SubmitButton />
      </header>
      <PipelineToolbar />
      <PipelineUI />
    </div>
  );
}

export default App;
