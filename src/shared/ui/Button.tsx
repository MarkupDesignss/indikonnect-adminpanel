import type { ButtonHTMLAttributes } from 'react';
export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  return <button type={type} className={`ik-button${variant === 'primary' ? ' ik-button--primary' : ''} ${className}`} {...props}/>;
}
