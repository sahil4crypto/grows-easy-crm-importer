'use client';

import React from 'react';

export default function ProgressDisplay({
  totalRows,
  processed,
  importedCount,
  skippedCount,
  logs,
  isComplete,
  onCancel
}) {
  const percentage = totalRows > 0 ? Math.round((processed / totalRows) * 100) : 0;

  return (
    <div className="glass-card fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!isComplete && <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>}
            {isComplete ? 'Import Complete' : 'Processing with AI...'}
          </h3>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {isComplete 
              ? 'Lead extraction and mapping has finished.' 
              : `Analyzing rows and mapping fields using LLM.`
            }
          </p>
        </div>
        <span style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--accent-primary)' }}>
          {percentage}%
        </span>
      </div>

      <div className="progress-bar-container">
        <div className="progress-bar-fill" style={{ width: `${percentage}%` }}></div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Processed</span>
          <span className="stat-value" style={{ color: 'var(--text-primary)' }}>
            {processed} <span style={{ fontSize: '16px', color: 'var(--text-muted)' }}>/ {totalRows}</span>
          </span>
        </div>
        
        <div className="stat-card" style={{ borderColor: 'rgba(16, 185, 129, 0.2)' }}>
          <span className="stat-label" style={{ color: 'var(--color-success)' }}>Imported Leads</span>
          <span className="stat-value imported">
            {importedCount}
          </span>
        </div>

        <div className="stat-card" style={{ borderColor: 'rgba(245, 158, 11, 0.2)' }}>
          <span className="stat-label" style={{ color: 'var(--color-warning)' }}>Skipped Leads</span>
          <span className="stat-value skipped">
            {skippedCount}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>Live Import Log</span>
        <div style={{
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '16px',
          fontFamily: 'monospace',
          fontSize: '12px',
          height: '180px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}>
          {logs.length === 0 ? (
            <span style={{ color: 'var(--text-muted)' }}>Waiting for import to start...</span>
          ) : (
            logs.map((log) => {
              let color = 'var(--text-primary)';
              if (log.type === 'success') color = 'var(--color-success)';
              else if (log.type === 'warn') color = 'var(--color-warning)';
              else if (log.type === 'error') color = 'var(--color-error)';
              
              return (
                <div key={log.id} style={{ display: 'flex', gap: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>[{log.timestamp}]</span>
                  <span style={{ color }}>{log.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {!isComplete && onCancel && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onCancel} className="btn btn-secondary btn-danger">
            Cancel Import
          </button>
        </div>
      )}
    </div>
  );
}
