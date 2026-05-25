import React from 'react';

const GlassCard = ({ children, className = '', hover = true }) => {
  return (
    <div 
      className={`
        glass-panel 
        rounded-2xl 
        p-6 
        shadow-glass-light 
        dark:shadow-glass-dark 
        transition-all 
        duration-300 
        ${hover ? 'hover:translate-y-[-4px] hover:shadow-neon-blue/20 hover:border-indigo-500/30' : ''} 
        ${className}
      `}
    >
      {children}
    </div>
  );
};

export default GlassCard;
