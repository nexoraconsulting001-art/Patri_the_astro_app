export interface DateTimeFieldProps {
  label: string;
  mode: 'date' | 'time';
  /** YYYY-MM-DD for dates, HH:MM (24-hour) for times, or '' when empty */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  testID: string;
  placeholder: string;
  /** Latest allowed date (YYYY-MM-DD), e.g. today for a birth date */
  max?: string;
  min?: string;
}
