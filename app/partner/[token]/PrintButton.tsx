'use client'
export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="no-print"
      style={{ minHeight: 44, padding: '0 18px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: 'inherit', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
    >
      Save as PDF
    </button>
  )
}
