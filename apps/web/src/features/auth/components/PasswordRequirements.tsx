import { passwordRequirements } from '@meal-mate/contracts';

export function PasswordRequirements({ value }: { value: string }) {
  return (
    <ul aria-label="Password requirements" className="space-y-1 text-xs text-slate-600">
      {passwordRequirements.map((rule) => (
        <li key={rule.label} className={rule.test(value) ? 'text-emerald-800' : ''}>
          <span className="sr-only">{rule.test(value) ? 'Met: ' : 'Needed: '}</span>
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
