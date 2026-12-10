import { useState } from 'react';
import TransactionForm from '@/components/TransactionForm';

export default function GlobalFAB() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TransactionForm externalOpen={open} onExternalOpenChange={setOpen} trigger={<span />} />
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden"
        style={{
          position: 'fixed',
          bottom: '62px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9100,
          width: '52px',
          height: '52px',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, #C9A84C, #A07830)',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 24px rgba(201,168,76,0.4)',
          transition: 'transform 0.15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.transform = 'translateX(-50%) scale(1.08)')}
        onMouseLeave={e => (e.currentTarget.style.transform = 'translateX(-50%) scale(1)')}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0f1310" strokeWidth="2.5" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </>
  );
}
