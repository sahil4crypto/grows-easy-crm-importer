'use client';

import React, { useState } from 'react';
import Papa from 'papaparse';
import ThemeToggle from '../components/ThemeToggle';
import FileUpload from '../components/FileUpload';
import PreviewTable from '../components/PreviewTable';
import ProgressDisplay from '../components/ProgressDisplay';
import ResultsTable from '../components/ResultsTable';

export default function Home() {
  const [step, setStep] = useState('UPLOAD');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [batchSize, setBatchSize] = useState(5);

  const [processed, setProcessed] = useState(0);
  const [importedLeads, setImportedLeads] = useState([]);
  const [skippedLeads, setSkippedLeads] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isImportComplete, setIsImportComplete] = useState(false);
  const [abortController, setAbortController] = useState(null);

  const addLog = (text, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, { id: Math.random().toString(), timestamp, type, text }]);
  };

  const handleFileSelect = (file) => {
    setFileName(file.name);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        setHeaders(results.meta.fields || []);
        setRows(results.data);
        setStep('PREVIEW');
      }
    });
  };

  const startImport = async () => {
    setStep('IMPORTING');
    setProcessed(0);
    setImportedLeads([]);
    setSkippedLeads([]);
    setLogs([]);
    setIsImportComplete(false);

    const controller = new AbortController();
    setAbortController(controller);
    addLog(`Initiating import wizard for ${rows.length} rows...`, 'info');
    addLog(`Batch size configured to ${batchSize} rows.`, 'info');

    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
      const response = await fetch(`${backendUrl}/api/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headers, rows, batchSize }),
        signal: controller.signal
      });

      if (!response.body) {
        throw new Error('Readable stream not supported by server response');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const eventStr of events) {
          if (!eventStr.trim()) continue;
          const lines = eventStr.split('\n');
          let eventName = 'message';
          let dataJson = '';

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.replace('event:', '').trim();
            } else if (line.startsWith('data:')) {
              dataJson = line.replace('data:', '').trim();
            }
          }

          if (dataJson) {
            const data = JSON.parse(dataJson);

            if (eventName === 'start') {
              addLog(`Backend importing started. Total rows: ${data.totalRows}`, 'info');
            } else if (eventName === 'batch_start') {
              addLog(`Processing rows ${data.startIndex + 1} to ${data.endIndex}...`, 'info');
            } else if (eventName === 'batch_success') {
              setProcessed(data.processed);
              data.latestResults.forEach(res => {
                if (res.is_valid && res.extracted) {
                  setImportedLeads(prev => [...prev, res.extracted]);
                } else {
                  setSkippedLeads(prev => [...prev, {
                    row: rows[res.original_index],
                    reason: res.reason || 'Missing email or phone',
                    originalIndex: res.original_index
                  }]);
                }
              });
              addLog(`Batch ${data.batchIndex + 1} done. success: ${data.importedCount}, skipped: ${data.skippedCount}`, 'success');
            } else if (eventName === 'complete') {
              addLog('All batches processed successfully!', 'success');
              addLog(`Successfully mapped: ${data.importedCount}. Skipped: ${data.skippedCount}`, 'info');

              setImportedLeads(data.imported);
              setSkippedLeads(data.skipped);
              setIsImportComplete(true);

              setTimeout(() => setStep('RESULTS'), 1500);
            } else if (eventName === 'fatal_error' || eventName === 'batch_error') {
              addLog(`Error reported: ${data.error || 'Transient batch failure'}`, 'error');
            }
          }
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        addLog('Import process cancelled by user.', 'warn');
      } else {
        addLog(`Fatal import error: ${err.message}`, 'error');
      }
      setIsImportComplete(true);
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">GE</div>
          <div>
            <h1 className="brand-title">GrowEasy</h1>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>AI Lead Importer</span>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
        <div className="wizard-steps">
          <div className={`step-indicator ${step === 'UPLOAD' ? 'active' : ''} ${step !== 'UPLOAD' ? 'completed' : ''}`}>
            <div className="step-number">1</div>
            <span>Upload</span>
          </div>
          <div className="step-divider"></div>
          <div className={`step-indicator ${step === 'PREVIEW' ? 'active' : ''} ${step === 'IMPORTING' || step === 'RESULTS' ? 'completed' : ''}`}>
            <div className="step-number">2</div>
            <span>Preview</span>
          </div>
          <div className="step-divider"></div>
          <div className={`step-indicator ${step === 'IMPORTING' ? 'active' : ''} ${step === 'RESULTS' ? 'completed' : ''}`}>
            <div className="step-number">3</div>
            <span>AI Mapping</span>
          </div>
          <div className="step-divider"></div>
          <div className={`step-indicator ${step === 'RESULTS' ? 'active' : ''}`}>
            <div className="step-number">4</div>
            <span>Results</span>
          </div>
        </div>
      </div>

      <main style={{ marginTop: '24px', display: 'flex', width: '100%', justifyContent: 'center' }}>
        {step === 'UPLOAD' && (
          <div style={{ width: '100%', maxWidth: '640px' }}>
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Upload CSV Leads</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Upload a spreadsheet containing leads. Our AI maps messy column structures to the target schema.
                </p>
              </div>
              <FileUpload onFileSelect={handleFileSelect} isLoading={false} />
            </div>
          </div>
        )}

        {step === 'PREVIEW' && (
          <div className="glass-card fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <h3 style={{ fontSize: '20px', fontWeight: 800 }}>Previewing CSV leads: {fileName}</h3>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>Confirm the raw CSV formatting looks correct before starting AI processing.</p>
              </div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                  <label htmlFor="batchSize" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Batch Size:</label>
                  <select
                    id="batchSize"
                    value={batchSize}
                    onChange={(e) => setBatchSize(Number(e.target.value))}
                    style={{
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-color)',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      outline: 'none',
                      fontWeight: 600
                    }}
                  >
                    <option value={2}>2 (Fast logs)</option>
                    <option value={5}>5 (Recommended)</option>
                    <option value={10}>10 (Standard)</option>
                  </select>
                </div>
                <button onClick={startImport} className="btn btn-primary">Start Import</button>
                <button onClick={() => setStep('UPLOAD')} className="btn btn-secondary">Back</button>
              </div>
            </div>
            <PreviewTable headers={headers} rows={rows} />
          </div>
        )}

        {step === 'IMPORTING' && (
          <div style={{ width: '100%', maxWidth: '800px' }}>
            <ProgressDisplay
              totalRows={rows.length}
              processed={processed}
              importedCount={importedLeads.length}
              skippedCount={skippedLeads.length}
              logs={logs}
              isComplete={isImportComplete}
              onCancel={() => abortController?.abort()}
            />
          </div>
        )}

        {step === 'RESULTS' && (
          <ResultsTable importedLeads={importedLeads} skippedLeads={skippedLeads} onReset={() => setStep('UPLOAD')} />
        )}
      </main>

      <footer style={{ marginTop: '40px', borderTop: '1px solid var(--border-color)', paddingTop: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
        <p>&copy; 2026 GrowEasy CRM Importer. Premium AI Data Integration Engine.</p>
      </footer>
    </div>
  );
}
