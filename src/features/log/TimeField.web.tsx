import React from 'react';
import { TextField } from '@/components/ui/text-field';

/** The web build has no system picker: the time typed as "YYYY-MM-DDTHH:MM". */
export function TimeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <TextField onChangeText={(v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) && onChange(v)} defaultValue={value} />;
}
