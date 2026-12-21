import { SchemaPage, sampleProductPage } from "@ai-admin/component-kit";

function App() {
  return (
    <div style={{ padding: 24 }}>
      <SchemaPage spec={sampleProductPage} />
    </div>
  );
}

export default App;
