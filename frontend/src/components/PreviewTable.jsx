'use client';

import React, { useState, useRef, useEffect } from 'react';

export default function PreviewTable({
  headers,
  rows,
  rowHeight = 44,
  viewportHeight = 400
}) {
  const containerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
      setScrollTop(0);
    }
  }, [rows]);

  const totalRows = rows.length;
  const totalHeight = totalRows * rowHeight;

  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - 5);
  const endIndex = Math.min(totalRows - 1, Math.floor((scrollTop + viewportHeight) / rowHeight) + 5);

  const visibleRows = rows.slice(startIndex, endIndex + 1);
  const offsetY = startIndex * rowHeight;

  if (rows.length === 0) {
    return (
      <div style={{
        padding: '32px',
        textAlign: 'center',
        color: 'var(--text-muted)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        background: 'var(--bg-secondary)'
      }}>
        No data to display.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div 
        ref={containerRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="table-container virtual-table-scroll" 
        style={{ height: `${viewportHeight}px`, overflowY: 'auto' }}
      >
        <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
          <table className="data-table" style={{ position: 'absolute', top: 0, left: 0, width: '100%' }}>
            <thead>
              <tr>
                <th style={{ width: '60px', textAlign: 'center' }}>#</th>
                {headers.map((h, i) => (
                  <th key={i} title={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {offsetY > 0 && <tr style={{ height: `${offsetY}px` }}><td colSpan={headers.length + 1} style={{ padding: 0, border: 0 }}></td></tr>}
              
              {visibleRows.map((row, relativeIdx) => {
                const absoluteIdx = startIndex + relativeIdx;
                return (
                  <tr key={absoluteIdx} style={{ height: `${rowHeight}px` }}>
                    <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
                      {absoluteIdx + 1}
                    </td>
                    {headers.map((h, colIdx) => (
                      <td key={colIdx} title={row[h] || ''}>
                        {row[h] !== undefined && row[h] !== null ? String(row[h]) : '-'}
                      </td>
                    ))}
                  </tr>
                );
              })}
              
              {totalHeight - offsetY - visibleRows.length * rowHeight > 0 && (
                <tr style={{ height: `${totalHeight - offsetY - visibleRows.length * rowHeight}px` }}>
                  <td colSpan={headers.length + 1} style={{ padding: 0, border: 0 }}></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
        <span>Showing virtualized rows {startIndex + 1} - {endIndex + 1} of {totalRows}</span>
        <span>Row height: {rowHeight}px</span>
      </div>
    </div>
  );
}
