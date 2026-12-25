import type { InputHTMLAttributes } from 'react';

export function formatMoneyValue(val: unknown): string {
  return typeof val === 'number' && val > 0 ? val.toLocaleString('id-ID') : '';
}

export interface MoneyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onValueChange: (value: number) => void;
}

export function MoneyInput({
  value,
  onValueChange,
  className = '',
  placeholder = '0',
  ...rest
}: MoneyInputProps) {
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      placeholder={placeholder}
      className={`input input-money${className ? ` ${className}` : ''}`}
      value={formatMoneyValue(value)}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '');
        onValueChange(digits ? Number(digits) : 0);
      }}
    />
  );
}
