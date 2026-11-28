'use client';

import { useState } from 'react';
import type { LabBeyondScene } from '@/server/validation';
import { FieldError } from './field-error';

const sceneLabels = {
  desk: 'Working at a desk',
  whiteboard: 'Sketching on a whiteboard',
  walk: 'City walk at dusk',
  coffee: 'Reading at a café',
  trek: 'Mountain trail at sunrise',
  music: 'Listening to music at home',
} satisfies Record<LabBeyondScene, string>;

export function LabBeyondImageField({
  disabled,
  creating,
  error,
  onCreate,
}: {
  disabled: boolean;
  creating: boolean;
  error: string;
  onCreate: (scene: LabBeyondScene, caption: string) => void;
}) {
  const [scene, setScene] = useState<LabBeyondScene>('desk');
  const [caption, setCaption] = useState('');

  return (
    <div className="studio-row-card">
      <label>
        Scene
        <select value={scene} onChange={(event) => setScene(event.target.value as LabBeyondScene)}>
          {Object.entries(sceneLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Caption (optional)
        <input value={caption} maxLength={160} onChange={(event) => setCaption(event.target.value)} />
      </label>
      <div className="studio-actions">
        <button
          className="button outline"
          type="button"
          disabled={disabled}
          onClick={() => onCreate(scene, caption)}
        >
          Create with AI
        </button>
      </div>
      {creating && <p role="status">Creating image…</p>}
      <FieldError message={error} />
    </div>
  );
}
