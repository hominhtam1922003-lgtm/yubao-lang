import { audioRateOptions } from '../core/studySession';

export function AudioRateSelect({ rate, onChange, testId }: {
  rate: number; onChange: (rate: number) => void; testId: string;
}) {
  return (
    <label className="bk-rate-select">
      <span>Tốc độ nghe</span>
      <select aria-label="Tốc độ nghe" title="Tốc độ học chuẩn mặc định 0.70x. Tốc độ phát thực tế được cân theo từng bản thu." data-testid={testId} value={rate.toFixed(2)}
        onChange={e => onChange(Number(e.target.value))}>
        {audioRateOptions(rate).map(r => (
          <option key={r} value={r.toFixed(2)}>{r.toFixed(2)}x</option>
        ))}
      </select>
    </label>
  );
}
