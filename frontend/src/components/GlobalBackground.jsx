import React from 'react';
import './GlobalBackground.css';

const GlobalBackground = () => {
  return (
    <div className="px-global-bg-wrapper" aria-hidden="true">
      {/* Soft Mesh Ambient Glows */}
      <div className="px-bg-glow px-bg-glow-orange"></div>
      <div className="px-bg-glow px-bg-glow-blue"></div>
      <div className="px-bg-glow px-bg-glow-green"></div>
      <div className="px-bg-glow px-bg-glow-yellow"></div>

      {/* Subtle Dot Grid Pattern Overlay */}
      <div className="px-bg-dot-grid"></div>

      {/* Subtle Linear Noise / Mesh Overlay */}
      <div className="px-bg-mesh-overlay"></div>

      {/* Floating Academic Micro Decorations (3% - 10% opacity) */}
      <div className="px-floating-deco deco-1">🎓</div>
      <div className="px-floating-deco deco-2">📚</div>
      <div className="px-floating-deco deco-3">📄</div>
      <div className="px-floating-deco deco-4">♻️</div>
      <div className="px-floating-deco deco-5">🌿</div>
      <div className="px-floating-deco deco-6">✨</div>
      <div className="px-floating-deco deco-7">⭐</div>
      <div className="px-floating-deco deco-8">📐</div>
      <div className="px-floating-deco deco-9">✏️</div>
      <div className="px-floating-deco deco-10">💡</div>

      {/* Soft Geometric Rings & Circles */}
      <div className="px-geo-ring ring-1"></div>
      <div className="px-geo-ring ring-2"></div>
      <div className="px-geo-ring ring-3"></div>
    </div>
  );
};

export default GlobalBackground;
