'use client';

import React, { useState } from 'react';
import Papa from 'papaparse';

export default function ResultsTable({ importedLeads, skippedLeads, onReset }) {
  const [activeTab, setActiveTab] = useState('imported');
  const [expandedSkipped, setExpandedSkipped] = useState(null);

  const downloadCSV = () => {
    if (importedLeads.length === 0) return;

    const columns = [
      'created_at',
      'name',
      'email',
      'country_code',
      'mobile_without_country_code',
      'company',
      'city',
      'state',
      'country',
      'lead_owner',
      'crm_status',
      'crm_note',
      'data_source',
      'possession_time',
      'description'
    ];

    const data = importedLeads.map(lead => {
      const row = {};
      columns.forEach(col => {
        let val = lead[col];
        if (typeof val === 'string') {
          val = val.replace(/\n/g, '\\n');
        }
        row[col] = val ?? '';
      });
      return row;
    });

    const csv = Papa.unparse({
      fields: columns,
      data
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `grows_easy_crm_leads_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'GOOD_LEAD_FOLLOW_UP': return 'badge badge-success';
      case 'SALE_DONE': return 'badge badge-success';
      case 'DID_NOT_CONNECT': return 'badge badge-warning';
      case 'BAD_LEAD': return 'badge badge-error';
      default: return 'badge';
    }
  };

  return (
    <div className="glass-card fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Extraction Summary</h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Review the mapped CRM leads and any skipped records.</p>
        </div>
        
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={downloadCSV} disabled={importedLeads.length === 0} className="btn btn-primary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            Export CRM CSV
          </button>
          
          <button onClick={onReset} className="btn btn-secondary">
            Import Another File
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', gap: '16px' }}>
        <button
          onClick={() => setActiveTab('imported')}
          style={{
            padding: '12px 8px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'imported' ? '2.5px solid var(--accent-primary)' : '2.5px solid transparent',
            color: activeTab === 'imported' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          Imported CRM Leads
          <span style={{
            fontSize: '11px',
            background: activeTab === 'imported' ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
            color: activeTab === 'imported' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            padding: '2px 8px',
            borderRadius: '10px'
          }}>
            {importedLeads.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('skipped')}
          style={{
            padding: '12px 8px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'skipped' ? '2.5px solid var(--accent-primary)' : '2.5px solid transparent',
            color: activeTab === 'skipped' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          Skipped Records
          <span style={{
            fontSize: '11px',
            background: activeTab === 'skipped' ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-tertiary)',
            color: activeTab === 'skipped' ? 'var(--color-warning)' : 'var(--text-secondary)',
            padding: '2px 8px',
            borderRadius: '10px'
          }}>
            {skippedLeads.length}
          </span>
        </button>
      </div>

      {activeTab === 'imported' ? (
        importedLeads.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No leads were successfully mapped and imported.
          </div>
        ) : (
          <div className="table-container" style={{ maxHeight: '420px' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '60px' }}>#</th>
                  <th>Created At</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Company</th>
                  <th>Status</th>
                  <th>Source</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {importedLeads.map((lead, idx) => (
                  <tr key={idx}>
                    <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{lead.created_at || '-'}</td>
                    <td style={{ fontWeight: 600 }}>{lead.name || '-'}</td>
                    <td>{lead.email || '-'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {lead.country_code ? `${lead.country_code} ` : ''}
                      {lead.mobile_without_country_code || '-'}
                    </td>
                    <td>{lead.company || '-'}</td>
                    <td>
                      <span className={getStatusBadgeClass(lead.crm_status)}>
                        {lead.crm_status || 'UNKNOWN'}
                      </span>
                    </td>
                    <td>
                      {lead.data_source ? (
                        <span className="badge badge-success" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                          {lead.data_source}
                        </span>
                      ) : '-'}
                    </td>
                    <td style={{ maxWidth: '200px' }} title={lead.crm_note}>
                      {lead.crm_note || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        skippedLeads.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No records were skipped. Excellent data quality!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="table-container" style={{ maxHeight: '420px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}></th>
                    <th style={{ width: '60px' }}>Row #</th>
                    <th>Reason</th>
                    <th>Name Check</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {skippedLeads.map((skipped, idx) => {
                    const rowKeys = Object.keys(skipped.row);
                    const nameKey = rowKeys.find(k => k.toLowerCase().includes('name'));
                    const nameVal = nameKey ? skipped.row[nameKey] : '';
                    const isExpanded = expandedSkipped === idx;

                    return (
                      <React.Fragment key={idx}>
                        <tr 
                          onClick={() => setExpandedSkipped(isExpanded ? null : idx)} 
                          style={{ cursor: 'pointer' }}
                        >
                          <td style={{ textAlign: 'center' }}>
                            <svg 
                              width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
                              style={{ transform: isExpanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s ease' }}
                            >
                              <polyline points="9 18 15 12 9 6"></polyline>
                            </svg>
                          </td>
                          <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                            {skipped.originalIndex + 1}
                          </td>
                          <td style={{ color: 'var(--color-error)', fontWeight: 500 }}>
                            {skipped.reason}
                          </td>
                          <td style={{ fontWeight: 600 }}>{nameVal || 'Unknown'}</td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                            Click to see raw row columns
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={5} style={{ background: 'var(--bg-tertiary)', padding: '16px' }}>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                                {Object.entries(skipped.row).map(([key, val]) => (
                                  <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
                                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                                      {key}
                                    </span>
                                    <span style={{ fontSize: '13px', color: 'var(--text-primary)', wordBreak: 'break-all' }}>
                                      {val || <em style={{ color: 'var(--text-muted)' }}>empty</em>}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
