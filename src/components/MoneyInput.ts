export function formatMoneyValue(val: unknown): string {
  return typeof val === 'number' && val > 0 ? val.toLocaleString('id-ID') : '';
}

export function bindMoneyInput(
  inputEl: HTMLInputElement | null,
  onValueChange?: (value: number) => void,
  options?: { onBlur?: () => void },
): void {
  if (!inputEl) return;
  inputEl.addEventListener('input', (e) => {
    const target = e.target as HTMLInputElement;
    const digits = target.value.replace(/\D/g, '');
    const num = digits ? Number(digits) : 0;
    target.value = formatMoneyValue(num);
    onValueChange?.(num);
  });
  if (options?.onBlur) {
    inputEl.addEventListener('blur', options.onBlur);
    inputEl.addEventListener('focusout', options.onBlur);
  }
}
