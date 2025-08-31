import React from 'react';
import './Card.css';

const Card = ({ 
  children, 
  variant = 'default', 
  padding = 'medium',
  className = '',
  onClick,
  ...props 
}) => {
  const cardClass = `card card-${variant} card-padding-${padding} ${className} ${onClick ? 'card-clickable' : ''}`.trim();
  
  return (
    <div
      className={cardClass}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;